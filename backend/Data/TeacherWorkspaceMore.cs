using Application.Auth;
using Data.Accounts;
using Data.Admin;
using Data.Classroom;
using Microsoft.EntityFrameworkCore;

namespace Data;

public sealed partial class TeacherPortalService
{
    public async Task<object> AnnouncementsAsync(string? token, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var scope = await LoadScopeAsync(teacher, ct);
        return new
        {
            sections = scope.Sections.Select(item => new { id = item.Id, name = item.Name }),
            items = await AnnouncementItemsAsync(teacher, scope, ct)
        };
    }

    public async Task<object> PostAnnouncementAsync(string? token, string? sectionId, string? subject, string? message, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var section = await OwnSectionAsync(teacher, ParseId(sectionId, "Module not found."), ct);
        var errors = new Dictionary<string, string>();
        var subj = RequireText(subject, 120, "subj", "Enter a subject of 1 to 120 characters.", errors);
        var msg = RequireText(message, 2000, "msg", "Enter a message of 1 to 2000 characters.", errors);
        if (errors.Count > 0) throw new AppException(422, "Check the announcement and try again.", errors);
        var row = new TeacherAnnouncement
        {
            Id = Guid.NewGuid(),
            TeacherId = teacher.Id,
            SectionId = section.Id,
            Subject = subj,
            Message = msg,
            CreatedAt = DateTimeOffset.UtcNow
        };
        _db.TeacherAnnouncements.Add(row);
        await _db.SaveChangesAsync(ct);
        return new { id = row.Id, subj = row.Subject, msg = row.Message, t = row.CreatedAt.ToUnixTimeMilliseconds() };
    }

    public async Task<object> ConversationsAsync(string? token, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var scope = await LoadScopeAsync(teacher, ct);
        var students = StudentMap(scope);
        var messages = await _db.Messages.AsNoTracking()
            .Where(item => item.ThreadType == "student" && item.TeacherId == teacher.Id)
            .ToListAsync(ct);
        return students.Values.Select(entry =>
        {
            var thread = messages.Where(item => item.StudentId == entry.Student.Id).OrderBy(item => item.CreatedAt).ToList();
            var last = thread.LastOrDefault();
            return new
            {
                student = new { id = entry.Student.Id, name = entry.Student.Name },
                sections = entry.Sections,
                last = last is null ? null : new { body = last.Body.Length > 140 ? last.Body[..140] : last.Body, at = last.CreatedAt.ToUnixTimeMilliseconds(), from = last.Sender },
                unread = thread.Count(item => item.Sender == "student" && !item.ReadByRecipient)
            };
        }).OrderByDescending(item => item.unread > 0).ThenByDescending(item => item.last?.at ?? 0).ThenBy(item => item.student.name).ToList();
    }

    public async Task<object> ConversationAsync(string? token, Guid studentId, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var scope = await LoadScopeAsync(teacher, ct);
        var entry = StudentMap(scope).GetValueOrDefault(studentId) ?? throw new AppException(404, "Student not found.");
        var messages = await _db.Messages.Where(item => item.ThreadType == "student" && item.TeacherId == teacher.Id && item.StudentId == studentId).OrderBy(item => item.CreatedAt).ToListAsync(ct);
        foreach (var message in messages.Where(item => item.Sender == "student" && !item.ReadByRecipient)) message.ReadByRecipient = true;
        await _db.SaveChangesAsync(ct);
        var student = await _db.Students.AsNoTracking().Include(item => item.Account).FirstAsync(item => item.Id == studentId, ct);
        return new
        {
            student = new { id = student.Id, name = student.Name, email = student.Account?.Email ?? "" },
            sections = entry.Sections,
            messages = messages.Select(MessageView)
        };
    }

    public async Task<object> SendStudentMessageAsync(string? token, Guid studentId, string? body, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var scope = await LoadScopeAsync(teacher, ct);
        if (!StudentMap(scope).ContainsKey(studentId)) throw new AppException(404, "Student not found.");
        var text = RequireBody(body);
        var message = new Message { Id = Guid.NewGuid(), ThreadType = "student", TeacherId = teacher.Id, StudentId = studentId, Sender = "teacher", Body = text, CreatedAt = DateTimeOffset.UtcNow };
        _db.Messages.Add(message);
        await _db.SaveChangesAsync(ct);
        return MessageView(message);
    }

    public async Task<object> AdminConversationAsync(string? token, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var messages = await _db.Messages.Where(item => item.ThreadType == "admin" && item.TeacherId == teacher.Id).OrderBy(item => item.CreatedAt).ToListAsync(ct);
        foreach (var message in messages.Where(item => item.Sender == "admin" && !item.ReadByRecipient)) message.ReadByRecipient = true;
        await _db.SaveChangesAsync(ct);
        return new { admin = new { id = "admin", name = "Admin team" }, messages = messages.Select(MessageView) };
    }

    public async Task<object> SendAdminMessageAsync(string? token, string? body, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var text = RequireBody(body);
        var message = new Message { Id = Guid.NewGuid(), ThreadType = "admin", TeacherId = teacher.Id, Sender = "teacher", Body = text, CreatedAt = DateTimeOffset.UtcNow };
        _db.Messages.Add(message);
        await _db.SaveChangesAsync(ct);
        return MessageView(message);
    }

    public async Task<object> AttendanceAsync(string? token, Guid sectionId, Guid lessonId, string? date, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var (section, lesson) = await AttendanceContextAsync(teacher, sectionId, lessonId, ct);
        var day = ParseDay(date);
        var record = await _db.AttendanceRecords.AsNoTracking().FirstOrDefaultAsync(item => item.LessonId == lesson.Id && item.AttendanceDate == day, ct);
        var entries = record is null ? [] : await _db.AttendanceEntries.AsNoTracking().Where(item => item.RecordId == record.Id).ToListAsync(ct);
        var saved = entries.ToDictionary(item => item.StudentId);
        var scope = await LoadScopeAsync(teacher, ct, section.Id);
        var current = Roster(scope, section.Id);
        var currentIds = current.Select(item => item.Id).ToHashSet();
        var students = current.Select(item => new
        {
            id = item.Id,
            name = item.Name,
            email = item.Email,
            present = saved.TryGetValue(item.Id, out var row) && row.Present,
            enrolled = true
        }).Cast<object>().ToList();
        foreach (var entry in entries.Where(item => !currentIds.Contains(item.StudentId)))
        {
            var student = await _db.Students.AsNoTracking().FirstOrDefaultAsync(item => item.Id == entry.StudentId, ct);
            students.Add(new { id = entry.StudentId, name = student?.Name ?? "Former student", email = "", present = entry.Present, enrolled = false });
        }
        return new
        {
            section = new { id = section.Id, name = section.Name },
            lesson = new { id = lesson.Id, title = lesson.Title },
            date = Iso(day),
            exists = record is not null,
            updatedAt = record?.UpdatedAt.ToUnixTimeMilliseconds(),
            source = record?.Source,
            students
        };
    }

    public async Task<object> AttendanceHistoryAsync(string? token, Guid sectionId, Guid lessonId, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var (_, lesson) = await AttendanceContextAsync(teacher, sectionId, lessonId, ct);
        var records = await _db.AttendanceRecords.AsNoTracking().Where(item => item.LessonId == lesson.Id).OrderByDescending(item => item.AttendanceDate).ToListAsync(ct);
        var ids = records.Select(item => item.Id).ToList();
        var entries = await _db.AttendanceEntries.AsNoTracking().Where(item => ids.Contains(item.RecordId)).ToListAsync(ct);
        return records.Select(item => new
        {
            date = Iso(item.AttendanceDate),
            total = entries.Count(row => row.RecordId == item.Id),
            present = entries.Count(row => row.RecordId == item.Id && row.Present),
            updatedAt = item.UpdatedAt.ToUnixTimeMilliseconds(),
            source = item.Source
        });
    }

    public async Task<object> SaveAttendanceAsync(string? token, Guid sectionId, Guid lessonId, string? date, List<AttendanceMark>? marks, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var (section, lesson) = await AttendanceContextAsync(teacher, sectionId, lessonId, ct);
        var errors = new Dictionary<string, string>();
        DateOnly day = default;
        if (!DateOnly.TryParse(date, out day) || Iso(day) != date) errors["date"] = "Choose a valid attendance date.";
        var enrolled = await _db.Enrollments.Where(item => item.SectionId == section.Id).Select(item => item.StudentId).ToListAsync(ct);
        if (enrolled.Count == 0) errors["students"] = "There are no enrolled students to mark attendance for.";
        if (marks is null) errors["students"] = "Submit attendance for the class roster.";
        var existing = DateOnly.TryParse(date, out _) ? await _db.AttendanceRecords.FirstOrDefaultAsync(item => item.LessonId == lesson.Id && item.AttendanceDate == day, ct) : null;
        var previous = existing is null ? [] : await _db.AttendanceEntries.Where(item => item.RecordId == existing.Id).Select(item => item.StudentId).ToListAsync(ct);
        var seen = new HashSet<Guid>();
        var rows = new List<(Guid Id, bool Present)>();
        foreach (var mark in marks ?? [])
        {
            if (!Guid.TryParse(mark.StudentId, out var studentId) || !seen.Add(studentId))
            {
                errors["students"] = "Each student must appear once.";
                continue;
            }
            if (!enrolled.Contains(studentId) && !previous.Contains(studentId))
            {
                errors["students"] = "Attendance can only be recorded for this module’s enrolled students.";
                continue;
            }
            if (mark.Present is null)
            {
                errors["students"] = "Choose present or absent for every student.";
                continue;
            }
            rows.Add((studentId, mark.Present.Value));
        }
        if (enrolled.Any(id => !seen.Contains(id))) errors["students"] = "Submit attendance for every enrolled student.";
        if (errors.Count > 0) throw new AppException(422, "Check the attendance and try again.", errors);
        var now = DateTimeOffset.UtcNow;
        var updated = existing is not null;
        if (existing is null)
        {
            existing = new AttendanceRecord
            {
                Id = Guid.NewGuid(),
                SectionId = section.Id,
                LessonId = lesson.Id,
                AttendanceDate = day,
                Source = "manual",
                CreatedAt = now,
                UpdatedAt = now
            };
            _db.AttendanceRecords.Add(existing);
        }
        else
        {
            existing.Source = "manual";
            existing.UpdatedAt = now;
            _db.AttendanceEntries.RemoveRange(await _db.AttendanceEntries.Where(item => item.RecordId == existing.Id).ToListAsync(ct));
        }
        await _db.SaveChangesAsync(ct);
        foreach (var row in rows)
            _db.AttendanceEntries.Add(new AttendanceEntry { RecordId = existing.Id, StudentId = row.Id, Present = row.Present });
        await _db.SaveChangesAsync(ct);
        return new { date = Iso(day), updated, updatedAt = now.ToUnixTimeMilliseconds() };
    }

    public async Task<object> MeetingsAsync(string? token, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var invited = await _db.MeetingInvitations.AsNoTracking().Where(item => item.TeacherId == teacher.Id).Select(item => item.MeetingId).ToListAsync(ct);
        var meetings = await _db.Meetings.AsNoTracking()
            .Where(item => item.OrganizerAccountId == teacher.AccountId || invited.Contains(item.Id))
            .OrderByDescending(item => item.CreatedAt)
            .ToListAsync(ct);
        var views = new List<object>();
        foreach (var meeting in meetings) views.Add(await MeetingViewAsync(meeting, teacher, ct));
        return views;
    }

    public async Task<object> CreateMeetingAsync(string? token, MeetingCreateInput input, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var errors = new Dictionary<string, string>();
        var withType = (input.WithType ?? "").Trim();
        if (withType is not ("admin" or "module")) errors["withType"] = "Choose Admin or students in one of your modules.";
        Section? section = null;
        if (withType == "module")
        {
            if (!Guid.TryParse(input.Section, out var sectionId)) errors["section"] = "Choose one of your modules.";
            else section = await _db.Sections.FirstOrDefaultAsync(item => item.Id == sectionId && item.TeacherId == teacher.Id, ct);
            if (section is null && !errors.ContainsKey("section")) throw new AppException(404, "Module not found.");
        }
        var values = ValidateMeeting(input, errors);
        if (errors.Count > 0) throw new AppException(422, "Check the meeting details and try again.", errors);
        var students = section is null ? [] : await EnrolledStudentsAsync(section.Id, ct);
        if (section is not null && students.Count == 0)
            throw new AppException(422, "Check the meeting details and try again.", new Dictionary<string, string> { ["section"] = "This module has no enrolled students to invite." });
        return await SaveMeetingAsync(teacher, section, null, values, withType == "module" ? "module" : "admin", false, students, ct);
    }

    public async Task<object> CreateModuleMeetingAsync(string? token, Guid sectionId, MeetingCreateInput input, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var section = await OwnSectionAsync(teacher, sectionId, ct);
        var errors = new Dictionary<string, string>();
        Lesson? lesson = null;
        if (!Guid.TryParse(input.Lesson, out var lessonId)) errors["lesson"] = "Choose a class from this module.";
        else
        {
            lesson = await _db.Lessons.FirstOrDefaultAsync(item => item.Id == lessonId && item.SectionId == section.Id, ct);
            if (lesson is null) errors["lesson"] = "Choose a class from this module.";
        }
        var values = ValidateMeeting(input, errors);
        if (errors.Count > 0) throw new AppException(422, "Check the meeting details and try again.", errors);
        var students = await EnrolledStudentsAsync(section.Id, ct);
        if (students.Count == 0)
            throw new AppException(422, "Check the meeting details and try again.", new Dictionary<string, string> { ["section"] = "This module has no enrolled students to invite." });
        return await SaveMeetingAsync(teacher, section, lesson, values, "module", true, students, ct);
    }

    public async Task<object> MeetingRoomAsync(string? token, Guid id, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var meeting = await VisibleMeetingAsync(teacher, id, ct);
        return await RoomPayloadAsync(meeting, teacher, ct);
    }

    public async Task<object> StartMeetingAsync(string? token, Guid id, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var meeting = await OrganizedMeetingAsync(teacher, id, ct);
        if (meeting.Status == "Scheduled")
        {
            meeting.Status = "Live";
            meeting.StartedAt = DateTimeOffset.UtcNow;
            meeting.UpdatedAt = DateTimeOffset.UtcNow;
            await _db.SaveChangesAsync(ct);
        }
        if (meeting.Status != "Live") throw new AppException(409, "This meeting is no longer live.");
        await JoinAsTeacherAsync(teacher, meeting, ct);
        return await RoomPayloadAsync(meeting, teacher, ct);
    }

    public async Task<object> RequestJoinAsync(string? token, Guid id, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var meeting = await _db.Meetings.FirstOrDefaultAsync(item => item.Id == id, ct) ?? throw new AppException(404, "Meeting invitation not found.");
        if (!await _db.MeetingInvitations.AnyAsync(item => item.MeetingId == id && item.TeacherId == teacher.Id, ct))
            throw new AppException(404, "Meeting invitation not found.");
        if (meeting.Status != "Live") throw new AppException(409, "This meeting is not live.");
        var existing = await _db.MeetingJoinRequests.FirstOrDefaultAsync(item => item.MeetingId == id && item.TeacherId == teacher.Id, ct);
        if (existing is null)
        {
            _db.MeetingJoinRequests.Add(new MeetingJoinRequest { Id = Guid.NewGuid(), MeetingId = id, TeacherId = teacher.Id, Status = "pending", RequestedAt = DateTimeOffset.UtcNow });
            await _db.SaveChangesAsync(ct);
        }
        return new { requested = true, meetingId = id };
    }

    public async Task<object> JoinMeetingAsync(string? token, Guid id, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var meeting = await VisibleMeetingAsync(teacher, id, ct);
        if (meeting.Status != "Live") throw new AppException(409, "This meeting is not live.");
        var organizer = meeting.OrganizerAccountId == teacher.AccountId;
        var admitted = await _db.MeetingJoinRequests.AnyAsync(item => item.MeetingId == id && item.TeacherId == teacher.Id && item.Status == "admitted", ct);
        if (!organizer && !admitted) throw new AppException(409, "The Admin must admit you before you can join.");
        await JoinAsTeacherAsync(teacher, meeting, ct);
        return await RoomPayloadAsync(meeting, teacher, ct);
    }

    public async Task LeaveMeetingAsync(string? token, Guid id, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        await VisibleMeetingAsync(teacher, id, ct);
        var participant = await _db.MeetingParticipants.FirstOrDefaultAsync(item => item.MeetingId == id && item.AccountId == teacher.AccountId, ct);
        if (participant is null) return;
        var open = await _db.MeetingPresences.Where(item => item.ParticipantId == participant.Id && item.LeftAt == null).ToListAsync(ct);
        foreach (var presence in open) presence.LeftAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(ct);
    }

    public async Task<object> EndMeetingAsync(string? token, Guid id, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var meeting = await OrganizedMeetingAsync(teacher, id, ct);
        if (meeting.Status != "Live") throw new AppException(409, "This meeting is not live.");
        meeting.Status = "Completed";
        meeting.EndedAt = DateTimeOffset.UtcNow;
        meeting.UpdatedAt = DateTimeOffset.UtcNow;
        var participantIds = await _db.MeetingParticipants.Where(item => item.MeetingId == id).Select(item => item.Id).ToListAsync(ct);
        var open = await _db.MeetingPresences.Where(item => participantIds.Contains(item.ParticipantId) && item.LeftAt == null).ToListAsync(ct);
        foreach (var presence in open) presence.LeftAt = meeting.EndedAt;
        await MeetingAttendance.ApplyAsync(_db, meeting, ct);
        await _db.SaveChangesAsync(ct);
        await LogAsync(teacher.AccountId, $"Ended meeting {meeting.Title}", ct);
        return await RoomPayloadAsync(meeting, teacher, ct);
    }
}
