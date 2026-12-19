using Data.Admin;
using Data.Classroom;
using Microsoft.EntityFrameworkCore;

namespace Data;

public static class MeetingAttendance
{
    public static async Task ApplyAsync(LmsDbContext db, Meeting meeting, CancellationToken ct)
    {
        if (!meeting.AutoAttendance || meeting.SectionId is null || meeting.LessonId is null || meeting.StartedAt is null || meeting.EndedAt is null)
            return;
        var started = meeting.StartedAt.Value;
        var ended = meeting.EndedAt.Value;
        var total = (ended - started).TotalMilliseconds;
        if (total <= 0) return;

        var studentIds = await db.Enrollments.Where(item => item.SectionId == meeting.SectionId).Select(item => item.StudentId).ToListAsync(ct);
        var students = await db.Students.Where(student => studentIds.Contains(student.Id)).ToListAsync(ct);
        var accounts = await db.Accounts.Where(account => students.Select(student => student.AccountId).Contains(account.Id)).ToListAsync(ct);
        var participants = await db.MeetingParticipants.Where(item => item.MeetingId == meeting.Id && item.Role == "student").ToListAsync(ct);
        var participantIds = participants.Select(item => item.Id).ToList();
        var presence = await db.MeetingPresences.Where(item => participantIds.Contains(item.ParticipantId)).ToListAsync(ct);

        var presentAccounts = new HashSet<Guid>();
        foreach (var participant in participants)
        {
            if (participant.AccountId is null) continue;
            var intervals = presence
                .Where(item => item.ParticipantId == participant.Id)
                .Select(item =>
                {
                    var from = item.JoinedAt < started ? started : item.JoinedAt;
                    var to = item.LeftAt is null || item.LeftAt > ended ? ended : item.LeftAt.Value;
                    return (from, to);
                })
                .Where(item => item.to > item.from)
                .OrderBy(item => item.from)
                .ToList();
            double attended = 0;
            DateTimeOffset? cursorStart = null;
            DateTimeOffset? cursorEnd = null;
            foreach (var interval in intervals)
            {
                if (cursorStart is null)
                {
                    cursorStart = interval.from;
                    cursorEnd = interval.to;
                    continue;
                }
                if (interval.from <= cursorEnd)
                {
                    if (interval.to > cursorEnd) cursorEnd = interval.to;
                    continue;
                }
                attended += (cursorEnd!.Value - cursorStart.Value).TotalMilliseconds;
                cursorStart = interval.from;
                cursorEnd = interval.to;
            }
            if (cursorStart is not null) attended += (cursorEnd!.Value - cursorStart.Value).TotalMilliseconds;
            if (attended >= total * 0.75) presentAccounts.Add(participant.AccountId.Value);
        }

        var date = DateOnly.FromDateTime(started.UtcDateTime);
        var record = await db.AttendanceRecords.FirstOrDefaultAsync(item => item.LessonId == meeting.LessonId && item.AttendanceDate == date, ct);
        var now = DateTimeOffset.UtcNow;
        if (record is null)
        {
            record = new AttendanceRecord
            {
                Id = Guid.NewGuid(),
                SectionId = meeting.SectionId.Value,
                LessonId = meeting.LessonId.Value,
                AttendanceDate = date,
                Source = "meeting",
                MeetingId = meeting.Id,
                CreatedAt = now,
                UpdatedAt = now
            };
            db.AttendanceRecords.Add(record);
            await db.SaveChangesAsync(ct);
        }
        else
        {
            record.Source = "meeting";
            record.MeetingId = meeting.Id;
            record.UpdatedAt = now;
            var existing = await db.AttendanceEntries.Where(item => item.RecordId == record.Id).ToListAsync(ct);
            db.AttendanceEntries.RemoveRange(existing);
            await db.SaveChangesAsync(ct);
        }

        foreach (var student in students)
        {
            db.AttendanceEntries.Add(new AttendanceEntry
            {
                RecordId = record.Id,
                StudentId = student.Id,
                Present = presentAccounts.Contains(student.AccountId)
            });
        }
        _ = accounts;
    }
}
