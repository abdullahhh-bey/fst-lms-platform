using Application.Auth;
using Data.Accounts;
using Data.Admin;
using Data.Classroom;
using Microsoft.EntityFrameworkCore;

namespace Data;

public sealed partial class TeacherPortalService
{
    private async Task<Scope> LoadScopeAsync(Teacher teacher, CancellationToken ct, Guid? sectionId = null)
    {
        var sections = await _db.Sections.AsNoTracking().Where(item => item.TeacherId == teacher.Id && (sectionId == null || item.Id == sectionId)).ToListAsync(ct);
        var sectionIds = sections.Select(item => item.Id).ToList();
        var courseIds = sections.Select(item => item.CourseId).Distinct().ToList();
        var courses = await _db.Courses.AsNoTracking().Where(item => courseIds.Contains(item.Id)).ToListAsync(ct);
        var batchIds = courses.Select(item => item.BatchId).Distinct().ToList();
        var batches = await _db.Batches.AsNoTracking().Where(item => batchIds.Contains(item.Id)).ToListAsync(ct);
        var enrollments = await _db.Enrollments.AsNoTracking().Where(item => sectionIds.Contains(item.SectionId)).ToListAsync(ct);
        var studentIds = enrollments.Select(item => item.StudentId).Distinct().ToList();
        var students = await _db.Students.AsNoTracking().Include(item => item.Account).Where(item => studentIds.Contains(item.Id)).ToListAsync(ct);
        var lessons = await _db.Lessons.AsNoTracking().Where(item => sectionIds.Contains(item.SectionId)).ToListAsync(ct);
        var lessonIds = lessons.Select(item => item.Id).ToList();
        var materials = await _db.Materials.AsNoTracking().Where(item => lessonIds.Contains(item.LessonId)).ToListAsync(ct);
        var fileIds = materials.Where(item => item.FileId != null).Select(item => item.FileId!.Value).ToList();
        var assignments = await _db.Assignments.AsNoTracking().Where(item => sectionIds.Contains(item.SectionId)).ToListAsync(ct);
        var assignmentIds = assignments.Select(item => item.Id).ToList();
        var submissions = await _db.Submissions.AsNoTracking().Where(item => assignmentIds.Contains(item.AssignmentId)).ToListAsync(ct);
        fileIds.AddRange(submissions.Where(item => item.FileId != null).Select(item => item.FileId!.Value));
        var files = await _db.StoredFiles.AsNoTracking().Where(item => fileIds.Contains(item.Id)).ToListAsync(ct);
        var quizzes = await _db.Quizzes.AsNoTracking().Where(item => sectionIds.Contains(item.SectionId)).ToListAsync(ct);
        var quizIds = quizzes.Select(item => item.Id).ToList();
        var questions = await _db.QuizQuestions.AsNoTracking().Where(item => quizIds.Contains(item.QuizId)).ToListAsync(ct);
        return new Scope(sections, courses, batches, enrollments, students, lessons, materials, files, assignments, submissions, quizzes, questions);
    }

    private List<object> CourseGroups(Scope scope, bool includeCounts = false)
    {
        var groups = new Dictionary<Guid, CourseGroup>();
        foreach (var section in scope.Sections)
        {
            var course = scope.Courses.FirstOrDefault(item => item.Id == section.CourseId);
            var batch = course is null ? null : scope.Batches.FirstOrDefault(item => item.Id == course.BatchId);
            if (course is null) continue;
            if (!groups.TryGetValue(course.Id, out var group))
            {
                group = new CourseGroup(course.Id, course.Name, course.Category, batch?.BatchNumber, batch?.Name ?? "", batch?.Status ?? "");
                groups[course.Id] = group;
            }
            group.Sections.Add(new
            {
                id = section.Id,
                name = section.Name,
                students = scope.Enrollments.Count(item => item.SectionId == section.Id),
                cap = section.Capacity ?? 0,
                sessions = includeCounts ? scope.Lessons.Count(item => item.SectionId == section.Id) : 0,
                assignments = includeCounts ? scope.Assignments.Count(item => item.SectionId == section.Id) : 0,
                quizzes = includeCounts ? scope.Quizzes.Count(item => item.SectionId == section.Id) : 0
            });
        }
        return groups.Values
            .OrderBy(item => item.BatchNum ?? 0)
            .ThenBy(item => item.Name)
            .Select(item => (object)new { id = item.Id, name = item.Name, cat = item.Cat, batchNum = item.BatchNum, batchName = item.BatchName, batchStatus = item.BatchStatus, sections = item.Sections })
            .ToList();
    }

    private async Task<object> AssignmentSummaryAsync(Assignment assignment, Scope scope, CancellationToken ct)
    {
        await Task.CompletedTask;
        var lesson = scope.Lessons.FirstOrDefault(item => item.Id == assignment.LessonId);
        var submitted = scope.Submissions.Count(item => item.AssignmentId == assignment.Id);
        return new
        {
            id = assignment.Id,
            title = assignment.Title,
            sectionId = assignment.SectionId,
            sectionName = SectionName(scope, assignment.SectionId),
            lesson = lesson?.Title ?? "",
            due = Iso(DueDate(assignment)),
            dueTime = DueTime(assignment),
            status = assignment.Status,
            pts = assignment.Points,
            submitted,
            enrolled = scope.Enrollments.Count(item => item.SectionId == assignment.SectionId),
            toGrade = scope.Submissions.Count(item => item.AssignmentId == assignment.Id && item.Status == "Submitted")
        };
    }

    private async Task<object> QuizSummaryAsync(Quiz quiz, Scope scope, CancellationToken ct)
    {
        var attempts = await _db.QuizAttempts.AsNoTracking().Where(item => item.QuizId == quiz.Id).ToListAsync(ct);
        var pending = 0;
        foreach (var attempt in attempts.Where(item => item.Status == "submitted"))
            if (await IsPendingAsync(attempt, ct)) pending++;
        var questions = scope.Questions.Where(item => item.QuizId == quiz.Id).ToList();
        return new
        {
            id = quiz.Id,
            title = quiz.Title,
            sectionName = SectionName(scope, quiz.SectionId),
            status = EffectiveStatus(quiz, Today()),
            opens = Iso(quiz.OpensOn),
            closes = Iso(quiz.ClosesOn),
            mins = quiz.DurationMinutes,
            questions = questions.Count,
            marks = questions.Sum(item => item.Marks),
            attempts = attempts.Count(item => item.Status == "submitted"),
            pending
        };
    }

    private async Task<List<AnnouncementItem>> AnnouncementItemsAsync(Teacher teacher, Scope scope, CancellationToken ct)
    {
        var sectionIds = scope.Sections.Select(item => item.Id).ToHashSet();
        var admin = await _db.Announcements.AsNoTracking().Where(item => item.AudienceType == "teachers").ToListAsync(ct);
        var own = await _db.TeacherAnnouncements.AsNoTracking().Where(item => item.TeacherId == teacher.Id && sectionIds.Contains(item.SectionId)).ToListAsync(ct);
        return admin.Select(item => new AnnouncementItem(item.Id, "Admin", item.Subject, item.Message, item.CreatedAt.ToUnixTimeMilliseconds(), ""))
            .Concat(own.Select(item => new AnnouncementItem(item.Id, "You", item.Subject, item.Message, item.CreatedAt.ToUnixTimeMilliseconds(), SectionName(scope, item.SectionId))))
            .OrderByDescending(item => item.t)
            .ToList();
    }

    private async Task<int> UnreadStudentMessagesAsync(Teacher teacher, Scope scope, CancellationToken ct)
    {
        var studentIds = scope.Enrollments.Select(item => item.StudentId).Distinct().ToList();
        return await _db.Messages.CountAsync(item => item.ThreadType == "student" && item.TeacherId == teacher.Id && item.StudentId != null && studentIds.Contains(item.StudentId.Value) && item.Sender == "student" && !item.ReadByRecipient, ct);
    }

    private static List<RosterStudent> Roster(Scope scope, Guid sectionId) =>
        scope.Enrollments.Where(item => item.SectionId == sectionId)
            .Select(item => scope.Students.FirstOrDefault(student => student.Id == item.StudentId))
            .Where(student => student is not null)
            .Select(student => new RosterStudent(student!.Id, student.Name, student.Account?.Email ?? "", student.Status))
            .OrderBy(item => item.Name)
            .ToList();

    private static Dictionary<Guid, StudentSections> StudentMap(Scope scope)
    {
        var map = new Dictionary<Guid, StudentSections>();
        foreach (var enrollment in scope.Enrollments)
        {
            var student = scope.Students.FirstOrDefault(item => item.Id == enrollment.StudentId);
            var section = scope.Sections.FirstOrDefault(item => item.Id == enrollment.SectionId);
            if (student is null || section is null) continue;
            if (!map.TryGetValue(student.Id, out var entry))
            {
                entry = new StudentSections(student, []);
                map[student.Id] = entry;
            }
            if (!entry.Sections.Contains(section.Name)) entry.Sections.Add(section.Name);
        }
        return map;
    }

    private object MaterialView(Material material, Scope scope)
    {
        var file = material.FileId is Guid id ? scope.Files.FirstOrDefault(item => item.Id == id) : null;
        return new
        {
            id = material.Id,
            type = material.MaterialType,
            title = material.Title,
            url = material.Url ?? "",
            text = material.Note ?? "",
            file = file is null ? null : new { name = file.OriginalName, size = file.ByteSize, href = $"/api/teacher/materials/{material.Id}/file" }
        };
    }

    private async Task<Section> OwnSectionAsync(Teacher teacher, Guid id, CancellationToken ct) =>
        await _db.Sections.FirstOrDefaultAsync(item => item.Id == id && item.TeacherId == teacher.Id, ct) ?? throw new AppException(404, "Module not found.");

    private async Task<Lesson> OwnLessonAsync(Teacher teacher, Guid id, CancellationToken ct)
    {
        var lesson = await _db.Lessons.FirstOrDefaultAsync(item => item.Id == id, ct);
        if (lesson is null || !await _db.Sections.AnyAsync(item => item.Id == lesson.SectionId && item.TeacherId == teacher.Id, ct))
            throw new AppException(404, "Class not found.");
        return lesson;
    }

    private async Task<Material> OwnMaterialAsync(Teacher teacher, Guid id, CancellationToken ct)
    {
        var material = await _db.Materials.FirstOrDefaultAsync(item => item.Id == id, ct) ?? throw new AppException(404, "Material not found.");
        await OwnLessonAsync(teacher, material.LessonId, ct);
        return material;
    }

    private async Task<Assignment> OwnAssignmentAsync(Teacher teacher, Guid id, CancellationToken ct)
    {
        var assignment = await _db.Assignments.FirstOrDefaultAsync(item => item.Id == id, ct);
        if (assignment is null || !await _db.Sections.AnyAsync(item => item.Id == assignment.SectionId && item.TeacherId == teacher.Id, ct))
            throw new AppException(404, "Assignment not found.");
        return assignment;
    }

    private async Task<Quiz> OwnQuizAsync(Teacher teacher, Guid id, CancellationToken ct)
    {
        var quiz = await _db.Quizzes.FirstOrDefaultAsync(item => item.Id == id, ct);
        if (quiz is null || !await _db.Sections.AnyAsync(item => item.Id == quiz.SectionId && item.TeacherId == teacher.Id, ct))
            throw new AppException(404, "Quiz not found.");
        return quiz;
    }

    private async Task<(Section Section, Lesson Lesson)> AttendanceContextAsync(Teacher teacher, Guid sectionId, Guid lessonId, CancellationToken ct)
    {
        var section = await OwnSectionAsync(teacher, sectionId, ct);
        var lesson = await OwnLessonAsync(teacher, lessonId, ct);
        if (lesson.SectionId != section.Id) throw new AppException(404, "Class not found.");
        return (section, lesson);
    }

    private async Task<Meeting> VisibleMeetingAsync(Teacher teacher, Guid id, CancellationToken ct)
    {
        var meeting = await _db.Meetings.FirstOrDefaultAsync(item => item.Id == id, ct) ?? throw new AppException(404, "Meeting not found.");
        var invited = await _db.MeetingInvitations.AnyAsync(item => item.MeetingId == id && item.TeacherId == teacher.Id, ct);
        if (meeting.OrganizerAccountId != teacher.AccountId && !invited) throw new AppException(404, "Meeting not found.");
        return meeting;
    }

    private async Task<Meeting> OrganizedMeetingAsync(Teacher teacher, Guid id, CancellationToken ct)
    {
        var meeting = await _db.Meetings.FirstOrDefaultAsync(item => item.Id == id && item.OrganizerRole == "teacher" && item.OrganizerAccountId == teacher.AccountId, ct);
        return meeting ?? throw new AppException(404, "Meeting not found.");
    }

    private async Task JoinAsTeacherAsync(Teacher teacher, Meeting meeting, CancellationToken ct)
    {
        var participant = await _db.MeetingParticipants.FirstOrDefaultAsync(item => item.MeetingId == meeting.Id && item.AccountId == teacher.AccountId, ct);
        if (participant is null)
        {
            participant = new MeetingParticipant { Id = Guid.NewGuid(), MeetingId = meeting.Id, AccountId = teacher.AccountId, Role = "teacher", DisplayName = teacher.Name };
            _db.MeetingParticipants.Add(participant);
            await _db.SaveChangesAsync(ct);
        }
        if (!await _db.MeetingPresences.AnyAsync(item => item.ParticipantId == participant.Id && item.LeftAt == null, ct))
            _db.MeetingPresences.Add(new MeetingPresence { Id = Guid.NewGuid(), ParticipantId = participant.Id, JoinedAt = DateTimeOffset.UtcNow });
        await _db.SaveChangesAsync(ct);
    }

    private async Task<object> SaveMeetingAsync(Teacher teacher, Section? section, Lesson? lesson, MeetingValues values, string withType, bool autoAttendance, List<Student> students, CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        var meeting = new Meeting
        {
            Id = Guid.NewGuid(),
            Title = values.Title,
            MeetingDate = values.Date,
            StartsAt = values.Time,
            DurationMinutes = values.Minutes,
            SectionId = section?.Id,
            LessonId = lesson?.Id,
            OrganizerAccountId = teacher.AccountId,
            OrganizerRole = "teacher",
            Status = "Scheduled",
            AutoAttendance = autoAttendance,
            AudienceLabel = section is null ? "Admin team" : $"Students · {section.Name}",
            CreatedAt = now,
            UpdatedAt = now
        };
        _db.Meetings.Add(meeting);
        await _db.SaveChangesAsync(ct);
        foreach (var student in students)
            _db.MeetingInvitations.Add(new MeetingInvitation { Id = Guid.NewGuid(), MeetingId = meeting.Id, StudentId = student.Id, CreatedAt = now });
        await _db.SaveChangesAsync(ct);
        await LogAsync(teacher.AccountId, $"Created meeting {meeting.Title}", ct);
        return await MeetingViewAsync(meeting, teacher, ct);
    }

    private async Task<object> MeetingViewAsync(Meeting meeting, Teacher teacher, CancellationToken ct)
    {
        var section = meeting.SectionId is Guid sectionId ? await _db.Sections.AsNoTracking().FirstOrDefaultAsync(item => item.Id == sectionId, ct) : null;
        var organizerName = meeting.OrganizerRole == "teacher"
            ? (meeting.OrganizerAccountId == teacher.AccountId ? teacher.Name : await TeacherNameAsync(meeting.OrganizerAccountId, ct))
            : "Admin";
        var withType = meeting.OrganizerRole == "teacher" && meeting.SectionId != null ? "module" : "admin";
        var count = await _db.MeetingParticipants.CountAsync(item => item.MeetingId == meeting.Id, ct);
        return new
        {
            id = meeting.Id,
            title = meeting.Title,
            date = Iso(meeting.MeetingDate),
            time = meeting.StartsAt.ToString("HH:mm"),
            mins = meeting.DurationMinutes,
            section = meeting.SectionId?.ToString() ?? "",
            lesson = meeting.LessonId?.ToString() ?? "",
            moduleName = section?.Name ?? "",
            organizerName,
            organizerId = meeting.OrganizerRole == "teacher" && meeting.OrganizerAccountId == teacher.AccountId ? teacher.Id : Guid.Empty,
            organizerRole = meeting.OrganizerRole,
            withType,
            withName = meeting.AudienceLabel ?? (withType == "module" ? "Module students" : "Admin team"),
            status = meeting.Status,
            autoAttendance = meeting.AutoAttendance,
            startedAt = meeting.StartedAt?.ToUnixTimeMilliseconds(),
            endedAt = meeting.EndedAt?.ToUnixTimeMilliseconds(),
            audienceLabel = meeting.AudienceLabel ?? "",
            participantCount = count
        };
    }

    private async Task<object> RoomPayloadAsync(Meeting meeting, Teacher teacher, CancellationToken ct)
    {
        var participants = await _db.MeetingParticipants.AsNoTracking().Where(item => item.MeetingId == meeting.Id).ToListAsync(ct);
        var ids = participants.Select(item => item.Id).ToList();
        var presence = await _db.MeetingPresences.AsNoTracking().Where(item => ids.Contains(item.ParticipantId)).ToListAsync(ct);
        var request = await _db.MeetingJoinRequests.AsNoTracking().FirstOrDefaultAsync(item => item.MeetingId == meeting.Id && item.TeacherId == teacher.Id, ct);
        var mine = participants.FirstOrDefault(item => item.AccountId == teacher.AccountId);
        var joined = mine is not null && presence.Any(item => item.ParticipantId == mine.Id && item.LeftAt == null);
        var organizer = meeting.OrganizerAccountId == teacher.AccountId;
        return new
        {
            meeting = await MeetingViewAsync(meeting, teacher, ct),
            participants = participants.Select(person => new
            {
                role = person.Role,
                id = person.AccountId,
                name = person.DisplayName,
                sessions = presence.Where(item => item.ParticipantId == person.Id).Select(item => new { joinedAt = item.JoinedAt.ToUnixTimeMilliseconds(), leftAt = item.LeftAt?.ToUnixTimeMilliseconds() })
            }),
            requests = Array.Empty<object>(),
            admitted = organizer || request?.Status == "admitted",
            joined,
            requested = request?.Status == "pending"
        };
    }

    private async Task<string> TeacherNameAsync(Guid? accountId, CancellationToken ct) =>
        accountId is null ? "Teacher" : (await _db.Teachers.AsNoTracking().FirstOrDefaultAsync(item => item.AccountId == accountId, ct))?.Name ?? "Teacher";

    private async Task<List<Student>> EnrolledStudentsAsync(Guid sectionId, CancellationToken ct)
    {
        var ids = await _db.Enrollments.Where(item => item.SectionId == sectionId).Select(item => item.StudentId).ToListAsync(ct);
        return await _db.Students.Where(item => ids.Contains(item.Id)).ToListAsync(ct);
    }

    private async Task SettleQuizzesAsync(List<Quiz> quizzes, CancellationToken ct)
    {
        foreach (var quiz in quizzes)
        {
            var tracked = await _db.Quizzes.FirstAsync(item => item.Id == quiz.Id, ct);
            await SettleQuizAsync(tracked, ct);
            quiz.Status = tracked.Status;
        }
    }

    private async Task SettleQuizAsync(Quiz quiz, CancellationToken ct, bool force = false)
    {
        var attempts = await _db.QuizAttempts.Where(item => item.QuizId == quiz.Id && item.Status == "in_progress").ToListAsync(ct);
        var now = DateTimeOffset.UtcNow;
        var changed = false;
        foreach (var attempt in attempts)
        {
            var windowEnd = new DateTimeOffset(quiz.ClosesOn.ToDateTime(new TimeOnly(23, 59, 59)), TimeSpan.Zero);
            var due = force || quiz.Status == "Closed" || now >= attempt.DeadlineAt || now >= windowEnd;
            if (!due) continue;
            await FinalizeAttemptAsync(attempt, ct);
            changed = true;
        }
        if (changed) await _db.SaveChangesAsync(ct);
    }

    private async Task FinalizeAttemptAsync(QuizAttempt attempt, CancellationToken ct)
    {
        var questions = await _db.QuizAttemptQuestions.Where(item => item.AttemptId == attempt.Id).ToListAsync(ct);
        if (questions.Count == 0)
        {
            var quiz = await _db.Quizzes.FirstAsync(item => item.Id == attempt.QuizId, ct);
            questions = await SnapshotAttemptAsync(quiz, attempt, ct);
        }
        var questionIds = questions.Select(item => item.Id).ToList();
        var options = await _db.QuizAttemptOptions.Where(item => questionIds.Contains(item.AttemptQuestionId)).ToListAsync(ct);
        var responses = await _db.QuizAttemptResponses.Where(item => questionIds.Contains(item.AttemptQuestionId)).ToListAsync(ct);
        var choices = await _db.QuizResponseChoices.Where(item => questionIds.Contains(item.AttemptQuestionId)).ToListAsync(ct);
        foreach (var question in questions.Where(item => item.QuestionType != "short"))
        {
            if (await _db.QuizQuestionScores.AnyAsync(item => item.AttemptQuestionId == question.Id, ct)) continue;
            var response = responses.FirstOrDefault(item => item.AttemptQuestionId == question.Id);
            var selected = choices.Where(item => item.AttemptQuestionId == question.Id).Select(item => item.AttemptOptionId).ToHashSet();
            var correct = options.Where(item => item.AttemptQuestionId == question.Id && item.IsCorrect).Select(item => item.Id).ToHashSet();
            var points = question.QuestionType switch
            {
                "tf" => response?.BooleanAnswer == question.CorrectBoolean ? question.Marks : 0,
                "mcq" or "multi" => selected.SetEquals(correct) && correct.Count > 0 ? question.Marks : 0,
                _ => 0
            };
            _db.QuizQuestionScores.Add(new QuizQuestionScore { AttemptQuestionId = question.Id, Points = points, GradedAt = DateTimeOffset.UtcNow });
        }
        attempt.Status = "submitted";
        attempt.SubmittedAt = DateTimeOffset.UtcNow;
        attempt.UpdatedAt = DateTimeOffset.UtcNow;
    }

    private async Task<List<QuizAttemptQuestion>> SnapshotAttemptAsync(Quiz quiz, QuizAttempt attempt, CancellationToken ct)
    {
        var questions = await _db.QuizQuestions.Where(item => item.QuizId == quiz.Id).OrderBy(item => item.Position).ToListAsync(ct);
        var created = new List<QuizAttemptQuestion>();
        foreach (var question in questions)
        {
            var snapshot = new QuizAttemptQuestion
            {
                Id = Guid.NewGuid(),
                AttemptId = attempt.Id,
                SourceQuestionId = question.Id,
                Position = question.Position,
                QuestionType = question.QuestionType,
                Body = question.Body,
                Marks = question.Marks,
                CorrectBoolean = question.CorrectBoolean,
                ModelAnswer = question.ModelAnswer
            };
            _db.QuizAttemptQuestions.Add(snapshot);
            created.Add(snapshot);
            var options = await _db.QuizOptions.Where(item => item.QuestionId == question.Id).OrderBy(item => item.Position).ToListAsync(ct);
            foreach (var option in options)
            {
                _db.QuizAttemptOptions.Add(new QuizAttemptOption
                {
                    Id = Guid.NewGuid(),
                    AttemptQuestionId = snapshot.Id,
                    SourceOptionId = option.Id,
                    Position = option.Position,
                    Body = option.Body,
                    IsCorrect = option.IsCorrect
                });
            }
        }
        await _db.SaveChangesAsync(ct);
        return created;
    }

    private async Task<bool> IsPendingAsync(QuizAttempt attempt, CancellationToken ct)
    {
        var shorts = await _db.QuizAttemptQuestions.AsNoTracking().Where(item => item.AttemptId == attempt.Id && item.QuestionType == "short").Select(item => item.Id).ToListAsync(ct);
        if (shorts.Count == 0) return false;
        var scored = await _db.QuizQuestionScores.CountAsync(item => shorts.Contains(item.AttemptQuestionId), ct);
        return scored < shorts.Count;
    }

    private async Task<int> PendingCountAsync(Quiz quiz, Scope scope, CancellationToken ct)
    {
        var attempts = await _db.QuizAttempts.AsNoTracking().Where(item => item.QuizId == quiz.Id && item.Status == "submitted").ToListAsync(ct);
        var count = 0;
        foreach (var attempt in attempts) if (await IsPendingAsync(attempt, ct)) count++;
        return count;
    }

    private async Task<string> AttemptStateAsync(Quiz quiz, QuizAttempt? attempt, CancellationToken ct)
    {
        if (attempt is null) return "Not attempted";
        if (attempt.Status == "in_progress") return "In progress";
        return await IsPendingAsync(attempt, ct) ? "Pending review" : "Graded";
    }

    private async Task<decimal> AttemptTotalAsync(QuizAttempt attempt, CancellationToken ct)
    {
        var ids = await _db.QuizAttemptQuestions.AsNoTracking().Where(item => item.AttemptId == attempt.Id).Select(item => item.Id).ToListAsync(ct);
        return await _db.QuizQuestionScores.AsNoTracking().Where(item => ids.Contains(item.AttemptQuestionId)).SumAsync(item => item.Points, ct);
    }

    private async Task<List<QuestionView>> QuestionViewsAsync(Guid quizId, CancellationToken ct)
    {
        var questions = await _db.QuizQuestions.AsNoTracking().Where(item => item.QuizId == quizId).OrderBy(item => item.Position).ToListAsync(ct);
        var ids = questions.Select(item => item.Id).ToList();
        var options = await _db.QuizOptions.AsNoTracking().Where(item => ids.Contains(item.QuestionId)).OrderBy(item => item.Position).ToListAsync(ct);
        return questions.Select(question =>
        {
            var rows = options.Where(item => item.QuestionId == question.Id).ToList();
            object correct = question.QuestionType == "tf" ? question.CorrectBoolean ?? false : rows.Where(item => item.IsCorrect).Select(item => item.Position).ToArray();
            return new QuestionView(question.Id, question.QuestionType, question.Body, question.Marks, rows.Select(item => item.Body).ToArray(), correct, question.ModelAnswer ?? "");
        }).ToList();
    }

    private async Task<List<AttemptQuestionView>> PaperAsync(Quiz quiz, QuizAttempt attempt, CancellationToken ct)
    {
        var questions = await _db.QuizAttemptQuestions.AsNoTracking().Where(item => item.AttemptId == attempt.Id).OrderBy(item => item.Position).ToListAsync(ct);
        if (questions.Count == 0)
        {
            var live = await QuestionViewsAsync(quiz.Id, ct);
            return live.Select(item => new AttemptQuestionView(item.id, item.type, item.text, item.marks, item.options, item.correct, item.model, null, null, item.type == "short")).ToList();
        }
        var ids = questions.Select(item => item.Id).ToList();
        var options = await _db.QuizAttemptOptions.AsNoTracking().Where(item => ids.Contains(item.AttemptQuestionId)).OrderBy(item => item.Position).ToListAsync(ct);
        var responses = await _db.QuizAttemptResponses.AsNoTracking().Where(item => ids.Contains(item.AttemptQuestionId)).ToListAsync(ct);
        var choices = await _db.QuizResponseChoices.AsNoTracking().Where(item => ids.Contains(item.AttemptQuestionId)).ToListAsync(ct);
        var scores = await _db.QuizQuestionScores.AsNoTracking().Where(item => ids.Contains(item.AttemptQuestionId)).ToListAsync(ct);
        return questions.Select(question =>
        {
            var rows = options.Where(item => item.AttemptQuestionId == question.Id).ToList();
            var response = responses.FirstOrDefault(item => item.AttemptQuestionId == question.Id);
            object? answer = question.QuestionType switch
            {
                "tf" => response?.BooleanAnswer,
                "short" => response?.TextAnswer,
                "mcq" => rows.Where(item => choices.Any(choice => choice.AttemptQuestionId == question.Id && choice.AttemptOptionId == item.Id)).Select(item => (int?)item.Position).FirstOrDefault(),
                "multi" => rows.Where(item => choices.Any(choice => choice.AttemptQuestionId == question.Id && choice.AttemptOptionId == item.Id)).Select(item => item.Position).ToArray(),
                _ => null
            };
            object correct = question.QuestionType == "tf" ? question.CorrectBoolean ?? false : rows.Where(item => item.IsCorrect).Select(item => item.Position).ToArray();
            var score = scores.FirstOrDefault(item => item.AttemptQuestionId == question.Id)?.Points;
            return new AttemptQuestionView(question.SourceQuestionId ?? question.Id, question.QuestionType, question.Body, question.Marks, rows.Select(item => item.Body).ToArray(), correct, question.ModelAnswer ?? "", answer, score, question.QuestionType == "short");
        }).ToList();
    }

    private static AssignmentValues ValidateAssignment(AssignmentInput input)
    {
        var errors = new Dictionary<string, string>();
        var title = RequireText(input.Title, 120, "title", "Enter a title of 1 to 120 characters.", errors);
        var desc = OptionalText(input.Desc, 5000, "desc", "Keep instructions under 5000 characters.", errors);
        if (!int.TryParse(input.Pts, out var points) || points is < 1 or > 1000) errors["pts"] = "Whole number from 1 to 1000.";
        if (!DateOnly.TryParse(input.Opens, out var opens)) errors["opens"] = "Pick a date.";
        if (!DateOnly.TryParse(input.Due, out var due)) errors["due"] = "Pick a date.";
        if (!TimeOnly.TryParse(input.DueTime, out var time)) errors["dueTime"] = "Use HH:MM.";
        if (!errors.ContainsKey("opens") && !errors.ContainsKey("due") && due < opens) errors["due"] = "Due date must be on or after the open date.";
        if (input.Type is not ("file" or "text")) errors["type"] = "Choose a submission type.";
        if (input.Status is not ("Draft" or "Published")) errors["status"] = "Choose a status.";
        if (errors.Count > 0) throw new AppException(422, "Check the assignment and try again.", errors);
        return new AssignmentValues(title, desc, opens, new DateTimeOffset(due.ToDateTime(time), TimeSpan.Zero), points, input.Type!, input.Status!);
    }

    private static QuizValues ValidateQuiz(QuizInput input)
    {
        var errors = new Dictionary<string, string>();
        var title = RequireText(input.Title, 120, "title", "Enter a title of 1 to 120 characters.", errors);
        var desc = OptionalText(input.Desc, 2000, "desc", "Keep instructions under 2000 characters.", errors);
        if (!int.TryParse(input.Mins, out var minutes) || minutes is < 1 or > 300) errors["mins"] = "Whole number from 1 to 300.";
        if (!DateOnly.TryParse(input.Opens, out var opens)) errors["opens"] = "Pick a date.";
        if (!DateOnly.TryParse(input.Closes, out var closes)) errors["closes"] = "Pick a date.";
        if (!errors.ContainsKey("opens") && !errors.ContainsKey("closes") && closes < opens) errors["closes"] = "Close date must be on or after the open date.";
        if (errors.Count > 0) throw new AppException(422, "Check the quiz and try again.", errors);
        return new QuizValues(title, desc, minutes, opens, closes);
    }

    private static QuestionValues ValidateQuestion(QuestionInput input)
    {
        var errors = new Dictionary<string, string>();
        if (input.Type is not ("mcq" or "multi" or "tf" or "short")) throw new AppException(422, "Choose a question type.", new Dictionary<string, string> { ["type"] = "Choose a question type." });
        var text = RequireText(input.Text, 1000, "text", "Enter a question of 1 to 1000 characters.", errors);
        if (!int.TryParse(input.Marks, out var marks) || marks is < 1 or > 100) errors["marks"] = "Whole number from 1 to 100.";
        var options = new List<string>();
        var correct = new List<int>();
        bool? tf = null;
        string? model = null;
        if (input.Type is "mcq" or "multi")
        {
            var raw = (input.Options ?? []).Select(item => (item ?? "").Trim()).ToList();
            var keep = raw.Select((value, index) => value.Length > 0 ? index : -1).Where(index => index >= 0).ToList();
            options = keep.Select(index => raw[index]).ToList();
            var chosen = (input.Correct ?? []).Where(number => keep.Contains(number)).Select(number => keep.IndexOf(number)).Distinct().OrderBy(number => number).ToList();
            correct = chosen;
            if (options.Count < 2) errors["options"] = "Add at least 2 options.";
            else if (options.Count > 6) errors["options"] = "Use at most 6 options.";
            else if (options.Any(item => item.Length > 200)) errors["options"] = "Keep each option under 200 characters.";
            else if (correct.Count == 0) errors["correct"] = input.Type == "mcq" ? "Mark the correct answer." : "Mark at least one correct answer.";
            else if (input.Type == "mcq" && correct.Count != 1) errors["correct"] = "Choose exactly one correct answer.";
        }
        else if (input.Type == "tf")
        {
            if (input.CorrectBoolean is true || string.Equals(input.CorrectText, "true", StringComparison.OrdinalIgnoreCase)) tf = true;
            else if (input.CorrectBoolean is false || string.Equals(input.CorrectText, "false", StringComparison.OrdinalIgnoreCase)) tf = false;
            else errors["correct"] = "Choose True or False.";
        }
        else model = OptionalText(input.Model, 1000, "model", "Keep the model answer under 1000 characters.", errors);
        if (errors.Count > 0) throw new AppException(422, "Check the question and try again.", errors);
        return new QuestionValues(input.Type!, text, marks, options, correct, tf, model);
    }

    private static MeetingValues ValidateMeeting(MeetingCreateInput input, Dictionary<string, string> errors)
    {
        var title = RequireText(input.Title, 120, "title", "Enter a title of 1 to 120 characters.", errors);
        if (!DateOnly.TryParse(input.Date, out var date) || Iso(date) != input.Date) errors["date"] = "Enter a valid date.";
        else if (date < Today()) errors["date"] = "Meeting date cannot be in the past.";
        if (!TimeOnly.TryParse(input.Time, out var time)) errors["time"] = "Enter a valid time.";
        if (!int.TryParse(input.Mins, out var minutes) || minutes is < 15 or > 240) errors["mins"] = "Choose a duration from 15 to 240 minutes.";
        return new MeetingValues(title, date, time, minutes);
    }

    private static DateOnly ParseDay(string? date)
    {
        if (!DateOnly.TryParse(date, out var day) || Iso(day) != date) throw new AppException(422, "Choose a valid attendance date.", new Dictionary<string, string> { ["date"] = "Choose a valid attendance date." });
        return day;
    }

    private async Task LogAsync(Guid actor, string action, CancellationToken ct)
    {
        _db.ActivityLog.Add(new ActivityEntry { Id = Guid.NewGuid(), OccurredAt = DateTimeOffset.UtcNow, ActorAccountId = actor, Action = action });
        try { await _db.SaveChangesAsync(ct); }
        catch { _db.ChangeTracker.Clear(); }
    }

    private static string RequireText(string? value, int max, string field, string message, Dictionary<string, string> errors)
    {
        var text = (value ?? "").Trim();
        if (text.Length < 1 || text.Length > max) errors[field] = message;
        return text;
    }

    private static string? OptionalText(string? value, int max, string field, string message, Dictionary<string, string> errors)
    {
        var text = (value ?? "").Trim();
        if (text.Length > max) errors[field] = message;
        return text.Length == 0 ? null : text;
    }

    private static string RequireBody(string? body)
    {
        var text = (body ?? "").Trim();
        if (text.Length is < 1 or > 2000) throw new AppException(422, "Write a message of 1 to 2000 characters.", new Dictionary<string, string> { ["body"] = "Write a message of 1 to 2000 characters." });
        return text;
    }

    private static Guid ParseId(string? value, string message) => Guid.TryParse(value, out var id) ? id : throw new AppException(404, message);
    private static string SectionName(Scope scope, Guid id) => scope.Sections.FirstOrDefault(item => item.Id == id)?.Name ?? "";
    private static DateOnly Today() => DateOnly.FromDateTime(DateTime.UtcNow);
    private static string Iso(DateOnly value) => value.ToString("yyyy-MM-dd");
    private static DateOnly DueDate(Assignment assignment) => DateOnly.FromDateTime(assignment.DueAt.UtcDateTime);
    private static string DueTime(Assignment assignment) => assignment.DueAt.UtcDateTime.ToString("HH:mm");
    private static DateOnly ParseDate(string value) => DateOnly.Parse(value);
    private static string EffectiveStatus(Quiz quiz, DateOnly today) => quiz.Status == "Active" ? (quiz.ClosesOn < today ? "Closed" : quiz.OpensOn > today ? "Scheduled" : "Active") : quiz.Status;
    private static bool IsHttp(string value) => Uri.TryCreate(value, UriKind.Absolute, out var uri) && uri.Scheme is "http" or "https";
    private static object MessageView(Message message) => new { id = message.Id, from = message.Sender, body = message.Body, at = message.CreatedAt.ToUnixTimeMilliseconds(), meetingId = message.MeetingId };

    private sealed record Scope(
        List<Section> Sections, List<Course> Courses, List<Batch> Batches, List<Enrollment> Enrollments, List<Student> Students,
        List<Lesson> Lessons, List<Material> Materials, List<StoredFile> Files, List<Assignment> Assignments, List<Submission> Submissions,
        List<Quiz> Quizzes, List<QuizQuestion> Questions);
    private sealed class CourseGroup(Guid id, string name, string cat, int? batchNum, string batchName, string batchStatus)
    {
        public Guid Id { get; } = id;
        public string Name { get; } = name;
        public string Cat { get; } = cat;
        public int? BatchNum { get; } = batchNum;
        public string BatchName { get; } = batchName;
        public string BatchStatus { get; } = batchStatus;
        public List<object> Sections { get; } = [];
    }
    private sealed record RosterStudent(Guid Id, string Name, string Email, string Status);
    private sealed record StudentSections(Student Student, List<string> Sections);
    private sealed record AnnouncementItem(Guid id, string from, string subj, string msg, long t, string sectionName);
    private sealed record AssignmentValues(string Title, string? Description, DateOnly Opens, DateTimeOffset DueAt, int Points, string Type, string Status);
    private sealed record QuizValues(string Title, string? Description, int Minutes, DateOnly Opens, DateOnly Closes);
    private sealed record QuestionValues(string Type, string Text, int Marks, List<string> Options, List<int> CorrectIndexes, bool? CorrectBoolean, string? Model);
    private sealed record MeetingValues(string Title, DateOnly Date, TimeOnly Time, int Minutes);
    private sealed record QuestionView(Guid id, string type, string text, int marks, string[] options, object correct, string model);
    private sealed record AttemptQuestionView(Guid id, string type, string text, int marks, string[] options, object correct, string model, object? answer, decimal? score, bool manual);
}

public sealed record AssignmentListItem(Guid Id, string Title, Guid SectionId, string SectionName, string Due, int Submitted, int Enrolled);
public sealed record AssignmentInput(string? Lesson, string? Title, string? Desc, string? Opens, string? Due, string? DueTime, string? Pts, string? Type, string? Status);
public sealed record QuizInput(string? Section, string? Title, string? Desc, string? Opens, string? Closes, string? Mins);
public sealed record QuestionInput(string? Id, string? Type, string? Text, string? Marks, List<string>? Options, List<int>? Correct, bool? CorrectBoolean, string? CorrectText, string? Model);
public sealed record MeetingCreateInput(string? WithType, string? Section, string? Lesson, string? Title, string? Date, string? Time, string? Mins);
public sealed record AttendanceMark(string? StudentId, bool? Present);
