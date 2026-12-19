using System.Security.Cryptography;
using System.Text.RegularExpressions;
using Application.Auth;
using Application.Files;
using Data.Accounts;
using Data.Admin;
using Data.Classroom;
using Microsoft.EntityFrameworkCore;

namespace Data;

public sealed partial class TeacherPortalService
{
    private static readonly Regex FileNameOk = new(@"\.(pdf|pptx?|docx?|xlsx?|txt|zip|png|jpe?g|ipynb)$", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
    private const int MaxUploadBytes = 10 * 1024 * 1024;

    public async Task<object> DashboardAsync(string? token, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var scope = await LoadScopeAsync(teacher, ct);
        await SettleQuizzesAsync(scope.Quizzes, ct);
        var today = Today();
        var horizon = today.AddDays(14);
        var courses = CourseGroups(scope);
        var published = scope.Assignments.Where(item => item.Status == "Published").ToList();
        var upcoming = published.Where(item => DueDate(item) >= today).OrderBy(DueDate).Select(item => new AssignmentListItem(
            item.Id, item.Title, item.SectionId, SectionName(scope, item.SectionId), Iso(DueDate(item)),
            scope.Submissions.Count(row => row.AssignmentId == item.Id),
            scope.Enrollments.Count(row => row.SectionId == item.SectionId))).ToList();
        var live = scope.Quizzes.Where(item => EffectiveStatus(item, today) == "Active").OrderBy(item => item.ClosesOn).Select(item => new
        {
            id = item.Id,
            title = item.Title,
            section = item.SectionId,
            sectionName = SectionName(scope, item.SectionId),
            closes = Iso(item.ClosesOn),
            mins = item.DurationMinutes,
            qn = scope.Questions.Count(question => question.QuizId == item.Id)
        }).ToList();
        var deadlines = upcoming.Where(item => ParseDate(item.Due) <= horizon).Select(item => new { kind = "assignment", id = item.Id, title = item.Title, sectionName = item.SectionName, date = item.Due })
            .Concat(live.Where(item => item.closes.Length > 0 && DateOnly.Parse(item.closes) <= horizon).Select(item => new { kind = "quiz", id = item.id, title = item.title, sectionName = item.sectionName, date = item.closes }))
            .OrderBy(item => item.date)
            .ToList();
        // deadlines keep assignment and quiz due dates in one list
        var announcements = await AnnouncementItemsAsync(teacher, scope, ct);
        var assignmentReview = published.Sum(item => scope.Submissions.Count(row => row.AssignmentId == item.Id && row.Status == "Submitted"));
        var quizReview = 0;
        foreach (var quiz in scope.Quizzes.Where(item => item.Status != "Draft"))
            quizReview += await PendingCountAsync(quiz, scope, ct);
        return new
        {
            teacher = View(teacher),
            kpis = new
            {
                courses = courses.Count,
                sections = scope.Sections.Count,
                students = scope.Enrollments.Select(item => item.StudentId).Distinct().Count(),
                upcomingAssignments = upcoming.Count,
                activeQuizzes = live.Count
            },
            courses,
            upcomingAssignments = upcoming.Select(item => new { id = item.Id, title = item.Title, section = item.SectionId, sectionName = item.SectionName, due = item.Due, submitted = item.Submitted, enrolled = item.Enrolled }),
            activeQuizzes = live,
            deadlines,
            announcements = announcements.Take(5),
            toReview = assignmentReview + quizReview,
            unreadQueries = await UnreadStudentMessagesAsync(teacher, scope, ct),
            mySections = scope.Sections.Select(item => new { id = item.Id, name = item.Name })
        };
    }

    public async Task<object> ClassesAsync(string? token, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var scope = await LoadScopeAsync(teacher, ct);
        return CourseGroups(scope, includeCounts: true);
    }

    public async Task<object> DirectoryAsync(string? token, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var scope = await LoadScopeAsync(teacher, ct);
        await SettleQuizzesAsync(scope.Quizzes, ct);
        var modules = scope.Sections.Select(section =>
        {
            var course = scope.Courses.FirstOrDefault(item => item.Id == section.CourseId);
            return new
            {
                id = section.Id,
                name = section.Name,
                course = course?.Name ?? "",
                students = Roster(scope, section.Id).Select(student => new { id = student.Id, name = student.Name })
            };
        });
        var assignments = new List<object>();
        foreach (var item in scope.Assignments.OrderBy(row => row.DueAt))
            assignments.Add(await AssignmentSummaryAsync(item, scope, ct));
        var quizzes = new List<object>();
        foreach (var item in scope.Quizzes)
            quizzes.Add(await QuizSummaryAsync(item, scope, ct));
        return new { modules, assignments, quizzes };
    }

    public async Task<object> SectionAsync(string? token, Guid id, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var section = await OwnSectionAsync(teacher, id, ct);
        var scope = await LoadScopeAsync(teacher, ct, section.Id);
        await SettleQuizzesAsync(scope.Quizzes, ct);
        var course = scope.Courses.FirstOrDefault(item => item.Id == section.CourseId);
        var batch = course is null ? null : scope.Batches.FirstOrDefault(item => item.Id == course.BatchId);
        var lessons = new List<object>();
        foreach (var lesson in scope.Lessons.Where(item => item.SectionId == section.Id).OrderBy(item => item.Position))
        {
            var materials = new List<object>();
            foreach (var material in scope.Materials.Where(item => item.LessonId == lesson.Id).OrderBy(item => item.CreatedAt))
                materials.Add(MaterialView(material, scope));
            var assignments = new List<object>();
            foreach (var assignment in scope.Assignments.Where(item => item.LessonId == lesson.Id).OrderBy(item => item.DueAt))
            {
                var submitted = scope.Submissions.Count(row => row.AssignmentId == assignment.Id);
                assignments.Add(new
                {
                    id = assignment.Id,
                    title = assignment.Title,
                    opens = Iso(assignment.OpensOn),
                    due = Iso(DueDate(assignment)),
                    dueTime = DueTime(assignment),
                    pts = assignment.Points,
                    status = assignment.Status,
                    type = assignment.SubmissionType,
                    submitted,
                    toGrade = scope.Submissions.Count(row => row.AssignmentId == assignment.Id && row.Status == "Submitted")
                });
            }
            lessons.Add(new
            {
                id = lesson.Id,
                title = lesson.Title,
                desc = lesson.Description ?? "",
                status = lesson.Status,
                order = lesson.Position,
                materials,
                assignments
            });
        }
        var quizzes = new List<object>();
        foreach (var quiz in scope.Quizzes.Where(item => item.SectionId == section.Id))
        {
            var summary = await QuizSummaryAsync(quiz, scope, ct);
            quizzes.Add(summary);
        }
        var announcements = await _db.TeacherAnnouncements.AsNoTracking()
            .Where(item => item.TeacherId == teacher.Id && item.SectionId == section.Id)
            .OrderByDescending(item => item.CreatedAt)
            .Select(item => new { id = item.Id, subj = item.Subject, msg = item.Message, t = item.CreatedAt.ToUnixTimeMilliseconds() })
            .ToListAsync(ct);
        return new
        {
            id = section.Id,
            name = section.Name,
            desc = section.Description ?? "",
            cap = section.Capacity ?? 0,
            course = new { id = course?.Id, name = course?.Name, cat = course?.Category },
            batch = new { num = batch?.BatchNumber, name = batch?.Name ?? "", status = batch?.Status ?? "" },
            enrolled = scope.Enrollments.Count(item => item.SectionId == section.Id),
            lessons,
            quizzes,
            students = Roster(scope, section.Id).Select(student => new { id = student.Id, name = student.Name, email = student.Email, status = student.Status }),
            announcements
        };
    }

    public async Task<object> CreateLessonAsync(string? token, Guid sectionId, string? title, string? desc, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var section = await OwnSectionAsync(teacher, sectionId, ct);
        var errors = new Dictionary<string, string>();
        var name = RequireText(title, 120, "title", "Enter a class name of 1 to 120 characters.", errors);
        var description = OptionalText(desc, 500, "desc", "Keep the description under 500 characters.", errors);
        if (errors.Count == 0 && await _db.Lessons.AnyAsync(item => item.SectionId == section.Id && item.Title.ToLower() == name.ToLower(), ct))
            errors["title"] = "A class with this name already exists here.";
        if (errors.Count > 0) throw new AppException(422, "Check the class details and try again.", errors);
        var position = await _db.Lessons.Where(item => item.SectionId == section.Id).MaxAsync(item => (int?)item.Position, ct) ?? 0;
        var now = DateTimeOffset.UtcNow;
        var lesson = new Lesson
        {
            Id = Guid.NewGuid(),
            SectionId = section.Id,
            Title = name,
            Description = description,
            Position = position + 1,
            Status = "Draft",
            CreatedAt = now,
            UpdatedAt = now
        };
        _db.Lessons.Add(lesson);
        await _db.SaveChangesAsync(ct);
        await LogAsync(teacher.AccountId, $"Created class {name}", ct);
        return new { id = lesson.Id };
    }

    public async Task UpdateLessonAsync(string? token, Guid id, string? title, string? desc, string? status, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var lesson = await OwnLessonAsync(teacher, id, ct);
        var errors = new Dictionary<string, string>();
        var name = RequireText(title ?? lesson.Title, 120, "title", "Enter a class name of 1 to 120 characters.", errors);
        var description = OptionalText(desc ?? lesson.Description, 500, "desc", "Keep the description under 500 characters.", errors);
        var nextStatus = status ?? lesson.Status;
        if (nextStatus is not ("Draft" or "Published")) errors["status"] = "Choose Draft or Published.";
        if (errors.Count == 0 && await _db.Lessons.AnyAsync(item => item.Id != lesson.Id && item.SectionId == lesson.SectionId && item.Title.ToLower() == name.ToLower(), ct))
            errors["title"] = "A class with this name already exists here.";
        if (errors.Count > 0) throw new AppException(422, "Check the class details and try again.", errors);
        lesson.Title = name;
        lesson.Description = description;
        lesson.Status = nextStatus;
        lesson.UpdatedAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(ct);
    }

    public async Task MoveLessonAsync(string? token, Guid id, int direction, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var lesson = await OwnLessonAsync(teacher, id, ct);
        var lessons = await _db.Lessons.Where(item => item.SectionId == lesson.SectionId).OrderBy(item => item.Position).ToListAsync(ct);
        var index = lessons.FindIndex(item => item.Id == lesson.Id);
        var target = index + (direction < 0 ? -1 : 1);
        if (index < 0 || target < 0 || target >= lessons.Count) return;
        var other = lessons[target];
        var currentPosition = lesson.Position;
        var otherPosition = other.Position;
        lesson.Position = 100000 + currentPosition;
        await _db.SaveChangesAsync(ct);
        other.Position = currentPosition;
        await _db.SaveChangesAsync(ct);
        lesson.Position = otherPosition;
        lesson.UpdatedAt = DateTimeOffset.UtcNow;
        other.UpdatedAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(ct);
    }

    public async Task DeleteLessonAsync(string? token, Guid id, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var lesson = await OwnLessonAsync(teacher, id, ct);
        var assignmentIds = await _db.Assignments.Where(item => item.LessonId == lesson.Id).Select(item => item.Id).ToListAsync(ct);
        if (await _db.Submissions.AnyAsync(item => assignmentIds.Contains(item.AssignmentId), ct))
            throw new AppException(409, "This class has assignments with student submissions, so it cannot be deleted. Unpublish it instead.");
        if (await _db.AttendanceRecords.AnyAsync(item => item.LessonId == lesson.Id, ct))
            throw new AppException(409, "This class has attendance records, so it cannot be deleted.");
        var materials = await _db.Materials.Where(item => item.LessonId == lesson.Id).ToListAsync(ct);
        var fileIds = materials.Where(item => item.FileId != null).Select(item => item.FileId!.Value).ToList();
        var files = await _db.StoredFiles.Where(item => fileIds.Contains(item.Id)).ToListAsync(ct);
        _db.Assignments.RemoveRange(await _db.Assignments.Where(item => item.LessonId == lesson.Id).ToListAsync(ct));
        await _db.SaveChangesAsync(ct);
        _db.Materials.RemoveRange(materials);
        await _db.SaveChangesAsync(ct);
        _db.Lessons.Remove(lesson);
        await _db.SaveChangesAsync(ct);
        _db.StoredFiles.RemoveRange(files);
        await _db.SaveChangesAsync(ct);
        foreach (var file in files) await _files.DeleteAsync(file.ObjectKey, ct);
        await LogAsync(teacher.AccountId, $"Deleted class {lesson.Title}", ct);
    }

    public async Task<object> AddMaterialAsync(string? token, Guid lessonId, string? type, string? title, string? url, string? text, string? fileName, string? contentType, Stream? file, long fileSize, Guid accountId, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        if (teacher.AccountId != accountId) throw new AppException(401, "Please sign in.");
        await OwnLessonAsync(teacher, lessonId, ct);
        var errors = new Dictionary<string, string>();
        if (type is not ("slides" or "file" or "link" or "note")) errors["type"] = "Choose a material type.";
        var name = RequireText(title, 120, "title", "Enter a title of 1 to 120 characters.", errors);
        string? link = null;
        string? note = null;
        StoredFile? stored = null;
        if (type == "note")
        {
            note = RequireText(text, 5000, "text", "Enter a note of 1 to 5000 characters.", errors);
        }
        else if (file is not null && fileSize > 0)
        {
            if (type == "link") errors["file"] = "A link material cannot include a file.";
            else if (!FileNameOk.IsMatch(fileName ?? "")) errors["file"] = "Allowed files: pdf, ppt, pptx, doc, docx, xls, xlsx, txt, zip, png, jpg, ipynb.";
            else if (fileSize > MaxUploadBytes) errors["file"] = "Each file must be 10 MB or smaller.";
        }
        else
        {
            link = (url ?? "").Trim();
            if (type == "file") errors["file"] = "Choose a file to upload.";
            else if (link.Length == 0) errors[type == "link" ? "url" : "file"] = type == "link" ? "Enter a full link starting with http:// or https://" : "Choose a file or paste a link.";
            else if (!IsHttp(link)) errors["url"] = "Enter a full link starting with http:// or https://";
        }
        if (errors.Count > 0) throw new AppException(422, "Check the material and try again.", errors);

        if (file is not null && fileSize > 0 && type is "slides" or "file")
        {
            if (!_files.IsConfigured) throw new AppException(503, "File storage is not configured.");
            var safeName = Path.GetFileName(fileName ?? "file");
            if (safeName.Length is < 1 or > 150) throw new AppException(422, "Check the material and try again.", new Dictionary<string, string> { ["file"] = "Use a file name of 1 to 150 characters." });
            await using var buffer = new MemoryStream();
            await file.CopyToAsync(buffer, ct);
            if (buffer.Length is <= 0 or > MaxUploadBytes) throw new AppException(422, "Check the material and try again.", new Dictionary<string, string> { ["file"] = "Each file must be 10 MB or smaller." });
            var bytes = buffer.ToArray();
            stored = new StoredFile
            {
                Id = Guid.NewGuid(),
                Bucket = _files.Bucket,
                ObjectKey = $"materials/{Guid.NewGuid():N}/{safeName}",
                OriginalName = safeName,
                ContentType = string.IsNullOrWhiteSpace(contentType) ? "application/octet-stream" : contentType,
                ByteSize = bytes.Length,
                ChecksumSha256 = Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant(),
                UploadedBy = teacher.AccountId,
                CreatedAt = DateTimeOffset.UtcNow
            };
            buffer.Position = 0;
            await _files.PutAsync(stored.ObjectKey, buffer, stored.ContentType, ct);
            _db.StoredFiles.Add(stored);
            await _db.SaveChangesAsync(ct);
            link = null;
        }

        var material = new Material
        {
            Id = Guid.NewGuid(),
            LessonId = lessonId,
            MaterialType = type!,
            Title = name,
            Url = link,
            Note = note,
            FileId = stored?.Id,
            CreatedAt = DateTimeOffset.UtcNow
        };
        _db.Materials.Add(material);
        try { await _db.SaveChangesAsync(ct); }
        catch
        {
            if (stored is not null) await _files.DeleteAsync(stored.ObjectKey, ct);
            throw;
        }
        return new { id = material.Id };
    }

    public async Task DeleteMaterialAsync(string? token, Guid id, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var material = await OwnMaterialAsync(teacher, id, ct);
        StoredFile? file = null;
        if (material.FileId is Guid fileId)
            file = await _db.StoredFiles.FirstOrDefaultAsync(item => item.Id == fileId, ct);
        _db.Materials.Remove(material);
        await _db.SaveChangesAsync(ct);
        if (file is not null)
        {
            _db.StoredFiles.Remove(file);
            await _db.SaveChangesAsync(ct);
            await _files.DeleteAsync(file.ObjectKey, ct);
        }
    }

    public async Task<StoredObject> MaterialFileAsync(string? token, Guid id, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var material = await OwnMaterialAsync(teacher, id, ct);
        if (material.FileId is not Guid fileId) throw new AppException(404, "File not found.");
        var file = await _db.StoredFiles.AsNoTracking().FirstOrDefaultAsync(item => item.Id == fileId, ct) ?? throw new AppException(404, "File not found.");
        return await _files.GetAsync(file.ObjectKey, file.OriginalName, file.ContentType, ct);
    }

    public async Task<object> CreateAssignmentAsync(string? token, AssignmentInput input, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var lesson = await OwnLessonAsync(teacher, ParseId(input.Lesson, "Class not found."), ct);
        var values = ValidateAssignment(input);
        var now = DateTimeOffset.UtcNow;
        var assignment = new Assignment
        {
            Id = Guid.NewGuid(),
            SectionId = lesson.SectionId,
            LessonId = lesson.Id,
            Title = values.Title,
            Description = values.Description,
            OpensOn = values.Opens,
            DueAt = values.DueAt,
            Points = values.Points,
            SubmissionType = values.Type,
            Status = values.Status,
            CreatedAt = now,
            UpdatedAt = now
        };
        _db.Assignments.Add(assignment);
        await _db.SaveChangesAsync(ct);
        return new { id = assignment.Id };
    }

    public async Task UpdateAssignmentAsync(string? token, Guid id, AssignmentInput input, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var assignment = await OwnAssignmentAsync(teacher, id, ct);
        var values = ValidateAssignment(input);
        assignment.Title = values.Title;
        assignment.Description = values.Description;
        assignment.OpensOn = values.Opens;
        assignment.DueAt = values.DueAt;
        assignment.Points = values.Points;
        assignment.SubmissionType = values.Type;
        assignment.Status = values.Status;
        assignment.UpdatedAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(ct);
    }

    public async Task DeleteAssignmentAsync(string? token, Guid id, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var assignment = await OwnAssignmentAsync(teacher, id, ct);
        if (await _db.Submissions.AnyAsync(item => item.AssignmentId == assignment.Id, ct))
            throw new AppException(409, "Students have already submitted work, so this assignment cannot be deleted. Set it to Draft to hide it.");
        _db.Assignments.Remove(assignment);
        await _db.SaveChangesAsync(ct);
    }

    public async Task<object> AssignmentsAsync(string? token, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var scope = await LoadScopeAsync(teacher, ct);
        var rows = new List<object>();
        foreach (var item in scope.Assignments.OrderBy(row => row.DueAt))
            rows.Add(await AssignmentSummaryAsync(item, scope, ct));
        return rows;
    }

    public async Task<object> AssignmentAsync(string? token, Guid id, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var assignment = await OwnAssignmentAsync(teacher, id, ct);
        var scope = await LoadScopeAsync(teacher, ct, assignment.SectionId);
        var section = scope.Sections.First(item => item.Id == assignment.SectionId);
        var lesson = scope.Lessons.FirstOrDefault(item => item.Id == assignment.LessonId);
        var course = scope.Courses.FirstOrDefault(item => item.Id == section.CourseId);
        var batch = course is null ? null : scope.Batches.FirstOrDefault(item => item.Id == course.BatchId);
        var due = assignment.DueAt;
        var rows = new List<object>();
        var submitted = 0;
        foreach (var student in Roster(scope, section.Id))
        {
            var submission = scope.Submissions.FirstOrDefault(item => item.AssignmentId == assignment.Id && item.StudentId == student.Id);
            var late = submission is not null && submission.SubmittedAt > due;
            var fileName = submission?.FileId is Guid fileId ? scope.Files.FirstOrDefault(item => item.Id == fileId)?.OriginalName ?? "" : "";
            var state = submission is null ? "Not submitted" : submission.Status == "Graded" ? "Graded" : late ? "Late" : "Submitted";
            if (state != "Not submitted") submitted++;
            rows.Add(new
            {
                student = new { id = student.Id, name = student.Name, email = student.Email },
                state,
                late,
                file = fileName.Length > 0 ? fileName : submission?.TextBody is string body ? (body.Length > 80 ? body[..80] : body) : "",
                hasFile = submission?.FileId != null,
                at = submission?.SubmittedAt.ToUnixTimeMilliseconds(),
                score = submission?.Score,
                feedback = submission?.Feedback ?? ""
            });
        }
        return new
        {
            id = assignment.Id,
            title = assignment.Title,
            desc = assignment.Description ?? "",
            opens = Iso(assignment.OpensOn),
            due = Iso(DueDate(assignment)),
            dueTime = DueTime(assignment),
            pts = assignment.Points,
            type = assignment.SubmissionType,
            status = assignment.Status,
            section = new { id = section.Id, name = section.Name },
            lesson = new { id = lesson?.Id, title = lesson?.Title ?? "" },
            course = course?.Name,
            batch = batch?.BatchNumber,
            rows,
            stats = new
            {
                enrolled = rows.Count,
                submitted,
                graded = scope.Submissions.Count(item => item.AssignmentId == assignment.Id && item.Status == "Graded")
            }
        };
    }

    public async Task GradeSubmissionAsync(string? token, Guid assignmentId, Guid studentId, string? score, string? feedback, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var assignment = await OwnAssignmentAsync(teacher, assignmentId, ct);
        if (!await _db.Enrollments.AnyAsync(item => item.SectionId == assignment.SectionId && item.StudentId == studentId, ct))
            throw new AppException(404, "Student not found.");
        var submission = await _db.Submissions.FirstOrDefaultAsync(item => item.AssignmentId == assignment.Id && item.StudentId == studentId, ct)
            ?? throw new AppException(409, "This student has not submitted yet.");
        var errors = new Dictionary<string, string>();
        if (!decimal.TryParse(score, out var points) || points < 0 || points > assignment.Points)
            errors["score"] = $"Enter a number from 0 to {assignment.Points}.";
        var note = OptionalText(feedback, 2000, "feedback", "Keep feedback under 2000 characters.", errors) ?? "";
        if (errors.Count > 0) throw new AppException(422, "Check the grade and try again.", errors);
        submission.Status = "Graded";
        submission.Score = points;
        submission.Feedback = note;
        submission.GradedAt = DateTimeOffset.UtcNow;
        submission.GradedBy = teacher.Id;
        submission.UpdatedAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(ct);
    }

    public async Task<StoredObject> SubmissionFileAsync(string? token, Guid assignmentId, Guid studentId, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var assignment = await OwnAssignmentAsync(teacher, assignmentId, ct);
        var submission = await _db.Submissions.AsNoTracking().FirstOrDefaultAsync(item => item.AssignmentId == assignment.Id && item.StudentId == studentId, ct)
            ?? throw new AppException(404, "Submission not found.");
        if (submission.FileId is not Guid fileId) throw new AppException(404, "File not found.");
        var file = await _db.StoredFiles.AsNoTracking().FirstOrDefaultAsync(item => item.Id == fileId, ct) ?? throw new AppException(404, "File not found.");
        return await _files.GetAsync(file.ObjectKey, file.OriginalName, file.ContentType, ct);
    }

    public async Task<object> CreateQuizAsync(string? token, QuizInput input, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var section = await OwnSectionAsync(teacher, ParseId(input.Section, "Module not found."), ct);
        var values = ValidateQuiz(input);
        var now = DateTimeOffset.UtcNow;
        var quiz = new Quiz
        {
            Id = Guid.NewGuid(),
            SectionId = section.Id,
            Title = values.Title,
            Instructions = values.Description,
            Status = "Draft",
            OpensOn = values.Opens,
            ClosesOn = values.Closes,
            DurationMinutes = values.Minutes,
            CreatedAt = now,
            UpdatedAt = now
        };
        _db.Quizzes.Add(quiz);
        await _db.SaveChangesAsync(ct);
        return new { id = quiz.Id };
    }

    public async Task UpdateQuizAsync(string? token, Guid id, QuizInput input, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var quiz = await OwnQuizAsync(teacher, id, ct);
        var values = ValidateQuiz(input);
        if (await _db.QuizAttempts.AnyAsync(item => item.QuizId == quiz.Id, ct) && values.Minutes != quiz.DurationMinutes)
            throw new AppException(409, "Students have already attempted this quiz, so the time limit cannot change.");
        quiz.Title = values.Title;
        quiz.Instructions = values.Description;
        quiz.OpensOn = values.Opens;
        quiz.ClosesOn = values.Closes;
        quiz.DurationMinutes = values.Minutes;
        quiz.UpdatedAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(ct);
    }

    public async Task DeleteQuizAsync(string? token, Guid id, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var quiz = await OwnQuizAsync(teacher, id, ct);
        if (await _db.QuizAttempts.AnyAsync(item => item.QuizId == quiz.Id, ct))
            throw new AppException(409, "Students have already attempted this quiz, so it cannot be deleted.");
        _db.Quizzes.Remove(quiz);
        await _db.SaveChangesAsync(ct);
    }

    public async Task SetQuizStatusAsync(string? token, Guid id, string? status, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var quiz = await OwnQuizAsync(teacher, id, ct);
        await SettleQuizAsync(quiz, ct);
        var questions = await _db.QuizQuestions.CountAsync(item => item.QuizId == quiz.Id, ct);
        var attempted = await _db.QuizAttempts.AnyAsync(item => item.QuizId == quiz.Id, ct);
        if (status == "Active")
        {
            if (questions == 0) throw new AppException(409, "Add at least one question before publishing.");
            if (quiz.ClosesOn < Today()) throw new AppException(409, "The close date has passed. Extend it in the quiz settings first.");
        }
        else if (status == "Draft")
        {
            if (attempted) throw new AppException(409, "Students have already attempted this quiz, so it cannot go back to draft.");
        }
        else if (status == "Closed")
        {
            if (quiz.Status != "Active") throw new AppException(409, "Only a published quiz can be closed.");
        }
        else throw new AppException(422, "Choose a valid quiz status.", new Dictionary<string, string> { ["status"] = "Choose a valid quiz status." });
        quiz.Status = status;
        quiz.UpdatedAt = DateTimeOffset.UtcNow;
        if (status == "Closed") await SettleQuizAsync(quiz, ct, force: true);
        await _db.SaveChangesAsync(ct);
    }

    public async Task<object> QuizzesAsync(string? token, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var scope = await LoadScopeAsync(teacher, ct);
        await SettleQuizzesAsync(scope.Quizzes, ct);
        var rows = new List<object>();
        foreach (var quiz in scope.Quizzes.OrderBy(item => item.ClosesOn))
            rows.Add(await QuizSummaryAsync(quiz, scope, ct));
        return rows;
    }

    public async Task<object> QuizAsync(string? token, Guid id, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var quiz = await OwnQuizAsync(teacher, id, ct);
        await SettleQuizAsync(quiz, ct);
        var scope = await LoadScopeAsync(teacher, ct, quiz.SectionId);
        var section = scope.Sections.First(item => item.Id == quiz.SectionId);
        var course = scope.Courses.FirstOrDefault(item => item.Id == section.CourseId);
        var batch = course is null ? null : scope.Batches.FirstOrDefault(item => item.Id == course.BatchId);
        var questions = await QuestionViewsAsync(quiz.Id, ct);
        var attempts = await _db.QuizAttempts.AsNoTracking().Where(item => item.QuizId == quiz.Id).ToListAsync(ct);
        var rows = new List<object>();
        foreach (var student in Roster(scope, section.Id))
        {
            var attempt = attempts.FirstOrDefault(item => item.StudentId == student.Id);
            var state = await AttemptStateAsync(quiz, attempt, ct);
            var submitted = attempt?.Status == "submitted";
            rows.Add(new
            {
                student = new { id = student.Id, name = student.Name, email = student.Email },
                state,
                score = submitted ? await AttemptTotalAsync(attempt!, ct) : (decimal?)null,
                at = submitted ? attempt!.SubmittedAt?.ToUnixTimeMilliseconds() : null
            });
        }
        return new
        {
            id = quiz.Id,
            title = quiz.Title,
            desc = quiz.Instructions ?? "",
            mins = quiz.DurationMinutes,
            opens = Iso(quiz.OpensOn),
            closes = Iso(quiz.ClosesOn),
            stored = quiz.Status,
            status = EffectiveStatus(quiz, Today()),
            section = new { id = section.Id, name = section.Name },
            course = course?.Name,
            batch = batch?.BatchNumber,
            questions,
            marks = questions.Sum(item => item.marks),
            attempts = attempts.Count(item => item.Status == "submitted"),
            inProgress = attempts.Count(item => item.Status == "in_progress"),
            rows,
            locked = attempts.Count > 0
        };
    }

    public async Task SaveQuestionAsync(string? token, Guid quizId, QuestionInput input, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var quiz = await OwnQuizAsync(teacher, quizId, ct);
        if (await _db.QuizAttempts.AnyAsync(item => item.QuizId == quiz.Id, ct))
            throw new AppException(409, "Students have already attempted this quiz, so its questions are locked.");
        var values = ValidateQuestion(input);
        QuizQuestion question;
        if (!string.IsNullOrWhiteSpace(input.Id))
        {
            var questionId = ParseId(input.Id, "Question not found.");
            question = await _db.QuizQuestions.FirstOrDefaultAsync(item => item.Id == questionId && item.QuizId == quiz.Id, ct)
                ?? throw new AppException(404, "Question not found.");
            var oldOptions = await _db.QuizOptions.Where(item => item.QuestionId == question.Id).ToListAsync(ct);
            _db.QuizOptions.RemoveRange(oldOptions);
        }
        else
        {
            var position = await _db.QuizQuestions.Where(item => item.QuizId == quiz.Id).MaxAsync(item => (int?)item.Position, ct) ?? 0;
            question = new QuizQuestion { Id = Guid.NewGuid(), QuizId = quiz.Id, Position = position + 1, CreatedAt = DateTimeOffset.UtcNow };
            _db.QuizQuestions.Add(question);
        }
        question.QuestionType = values.Type;
        question.Body = values.Text;
        question.Marks = values.Marks;
        question.CorrectBoolean = values.CorrectBoolean;
        question.ModelAnswer = values.Model;
        question.UpdatedAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(ct);
        for (var index = 0; index < values.Options.Count; index++)
        {
            _db.QuizOptions.Add(new QuizOption
            {
                Id = Guid.NewGuid(),
                QuestionId = question.Id,
                Position = index,
                Body = values.Options[index],
                IsCorrect = values.CorrectIndexes.Contains(index)
            });
        }
        await _db.SaveChangesAsync(ct);
    }

    public async Task DeleteQuestionAsync(string? token, Guid quizId, Guid questionId, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var quiz = await OwnQuizAsync(teacher, quizId, ct);
        if (await _db.QuizAttempts.AnyAsync(item => item.QuizId == quiz.Id, ct))
            throw new AppException(409, "Students have already attempted this quiz, so its questions are locked.");
        var question = await _db.QuizQuestions.FirstOrDefaultAsync(item => item.Id == questionId && item.QuizId == quiz.Id, ct)
            ?? throw new AppException(404, "Question not found.");
        _db.QuizQuestions.Remove(question);
        await _db.SaveChangesAsync(ct);
        if (!await _db.QuizQuestions.AnyAsync(item => item.QuizId == quiz.Id, ct) && quiz.Status == "Active")
        {
            quiz.Status = "Draft";
            quiz.UpdatedAt = DateTimeOffset.UtcNow;
            await _db.SaveChangesAsync(ct);
        }
    }

    public async Task<object> AttemptAsync(string? token, Guid quizId, Guid studentId, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var quiz = await OwnQuizAsync(teacher, quizId, ct);
        if (!await _db.Enrollments.AnyAsync(item => item.SectionId == quiz.SectionId && item.StudentId == studentId, ct))
            throw new AppException(404, "Student not found.");
        await SettleQuizAsync(quiz, ct);
        var attempt = await _db.QuizAttempts.FirstOrDefaultAsync(item => item.QuizId == quiz.Id && item.StudentId == studentId, ct)
            ?? throw new AppException(404, "Attempt not found.");
        if (attempt.Status != "submitted") throw new AppException(409, "This attempt is still in progress.");
        var student = await _db.Students.AsNoTracking().FirstAsync(item => item.Id == studentId, ct);
        var paper = await PaperAsync(quiz, attempt, ct);
        return new
        {
            student = new { id = student.Id, name = student.Name },
            at = attempt.SubmittedAt?.ToUnixTimeMilliseconds(),
            total = paper.Sum(item => item.score ?? 0),
            max = paper.Sum(item => item.marks),
            questions = paper
        };
    }

    public async Task GradeAnswerAsync(string? token, Guid quizId, Guid studentId, Guid questionId, string? score, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(token, ct);
        var quiz = await OwnQuizAsync(teacher, quizId, ct);
        if (!await _db.Enrollments.AnyAsync(item => item.SectionId == quiz.SectionId && item.StudentId == studentId, ct))
            throw new AppException(404, "Student not found.");
        await SettleQuizAsync(quiz, ct);
        var attempt = await _db.QuizAttempts.FirstOrDefaultAsync(item => item.QuizId == quiz.Id && item.StudentId == studentId, ct)
            ?? throw new AppException(404, "Attempt not found.");
        if (attempt.Status != "submitted") throw new AppException(409, "This attempt is still in progress.");
        var question = await _db.QuizAttemptQuestions.FirstOrDefaultAsync(item => item.AttemptId == attempt.Id && (item.Id == questionId || item.SourceQuestionId == questionId), ct);
        if (question is null)
        {
            var live = await _db.QuizQuestions.FirstOrDefaultAsync(item => item.Id == questionId && item.QuizId == quiz.Id, ct)
                ?? throw new AppException(404, "Question not found.");
            if (live.QuestionType != "short") throw new AppException(409, "This question is graded automatically.");
            throw new AppException(404, "Question not found.");
        }
        if (question.QuestionType != "short") throw new AppException(409, "This question is graded automatically.");
        if (!decimal.TryParse(score, out var points) || points < 0 || points > question.Marks)
            throw new AppException(422, "Check the marks and try again.", new Dictionary<string, string> { ["score"] = $"Enter a number from 0 to {question.Marks}." });
        var row = await _db.QuizQuestionScores.FirstOrDefaultAsync(item => item.AttemptQuestionId == question.Id, ct);
        if (row is null)
        {
            _db.QuizQuestionScores.Add(new QuizQuestionScore { AttemptQuestionId = question.Id, Points = points, GradedBy = teacher.Id, GradedAt = DateTimeOffset.UtcNow });
        }
        else
        {
            row.Points = points;
            row.GradedBy = teacher.Id;
            row.GradedAt = DateTimeOffset.UtcNow;
        }
        await _db.SaveChangesAsync(ct);
    }
}
