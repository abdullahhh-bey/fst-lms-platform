using Application.Auth;
using Data.Accounts;
using Data.Admin;
using Microsoft.EntityFrameworkCore;

namespace Data;

public sealed class AdminService
{
    private readonly LmsDbContext _db;
    private readonly AccountAdminService _accounts;

    public AdminService(LmsDbContext db, AccountAdminService accounts)
    {
        _db = db;
        _accounts = accounts;
    }

    public async Task<object> DashboardAsync(CancellationToken ct)
    {
        var weekAgo = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-7));
        var students = await _db.Students.AsNoTracking().Include(student => student.Account).ToListAsync(ct);
        var enrollments = await _db.Enrollments.AsNoTracking().ToListAsync(ct);
        var sections = await _db.Sections.AsNoTracking().ToListAsync(ct);
        var courses = await _db.Courses.AsNoTracking().ToListAsync(ct);
        var batches = await _db.Batches.AsNoTracking().ToListAsync(ct);
        var recent = students
            .OrderByDescending(student => student.JoinedOn)
            .ThenByDescending(student => student.StudentCode)
            .Take(4)
            .Select(student => new
            {
                id = student.Id,
                name = student.Name,
                email = student.Account?.Email ?? "",
                status = student.Status,
                on = Iso(student.JoinedOn),
                modules = enrollments.Count(item => item.StudentId == student.Id)
            });
        var unassigned = sections.Count(section =>
        {
            var course = courses.FirstOrDefault(item => item.Id == section.CourseId);
            var batch = batches.FirstOrDefault(item => item.Id == course?.BatchId);
            return section.TeacherId is null && batch?.Status != "Completed";
        });
        return new
        {
            students = students.Count,
            activeBatches = batches.Count(batch => batch.Status == "Active"),
            faculty = await _db.Teachers.CountAsync(teacher => teacher.Active, ct),
            newDemos = await _db.DemoRegistrations.CountAsync(demo => demo.RegisteredOn >= weekAgo, ct),
            unassignedModules = unassigned,
            recent
        };
    }

    public async Task<object> BatchesAsync(CancellationToken ct)
    {
        var batches = await _db.Batches.AsNoTracking().OrderByDescending(batch => batch.BatchNumber).ToListAsync(ct);
        var courses = await _db.Courses.AsNoTracking().ToListAsync(ct);
        var sections = await _db.Sections.AsNoTracking().ToListAsync(ct);
        var enrollments = await _db.Enrollments.AsNoTracking().ToListAsync(ct);
        return batches.Select(batch => BatchSummary(batch, courses, sections, enrollments)).ToList();
    }

    public async Task<object> BatchAsync(Guid id, CancellationToken ct)
    {
        var batch = await _db.Batches.AsNoTracking().FirstOrDefaultAsync(item => item.Id == id, ct) ?? throw new AppException(404, "Batch not found.");
        var courses = await _db.Courses.AsNoTracking().Where(course => course.BatchId == id).ToListAsync(ct);
        var courseIds = courses.Select(course => course.Id).ToList();
        var sections = await _db.Sections.AsNoTracking().Where(section => courseIds.Contains(section.CourseId)).ToListAsync(ct);
        var sectionIds = sections.Select(section => section.Id).ToList();
        var enrollments = await _db.Enrollments.AsNoTracking().Where(item => sectionIds.Contains(item.SectionId)).ToListAsync(ct);
        return new
        {
            id = batch.Id,
            num = batch.BatchNumber,
            name = batch.Name ?? "",
            desc = batch.Description ?? "",
            start = Iso(batch.StartsOn),
            status = batch.Status,
            modules = sections.Count,
            students = enrollments.Select(item => item.StudentId).Distinct().Count(),
            courses = courses.Select(course =>
            {
                var courseSections = sections.Where(section => section.CourseId == course.Id).ToList();
                var ids = courseSections.Select(section => section.Id).ToHashSet();
                return new
                {
                    id = course.Id,
                    batch = course.BatchId,
                    name = course.Name,
                    cat = course.Category,
                    desc = course.Description ?? "",
                    modules = courseSections.Count,
                    students = enrollments.Where(item => ids.Contains(item.SectionId)).Select(item => item.StudentId).Distinct().Count()
                };
            }).ToList()
        };
    }

    public async Task<object> CreateBatchAsync(Guid actor, BatchInput input, CancellationToken ct)
    {
        var values = await ValidateBatchAsync(input, null, ct);
        var now = DateTimeOffset.UtcNow;
        var batch = new Batch { Id = Guid.NewGuid(), BatchNumber = values.Num, Name = values.Name, Description = values.Desc, StartsOn = values.Start, Status = values.Status, CreatedAt = now, UpdatedAt = now };
        _db.Batches.Add(batch);
        await _db.SaveChangesAsync(ct);
        await Log(actor, $"Created batch {batch.BatchNumber}", ct);
        return BatchSummary(batch, [], [], []);
    }

    public async Task<object> UpdateBatchAsync(Guid actor, Guid id, BatchInput input, CancellationToken ct)
    {
        var batch = await _db.Batches.FirstOrDefaultAsync(item => item.Id == id, ct) ?? throw new AppException(404, "Batch not found.");
        var values = await ValidateBatchAsync(input, id, ct);
        batch.BatchNumber = values.Num;
        batch.Name = values.Name;
        batch.Description = values.Desc;
        batch.StartsOn = values.Start;
        batch.Status = values.Status;
        batch.UpdatedAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(ct);
        await Log(actor, $"Updated batch {batch.BatchNumber}", ct);
        return await BatchAsync(id, ct);
    }

    public async Task DeleteBatchAsync(Guid actor, Guid id, CancellationToken ct)
    {
        var batch = await _db.Batches.FirstOrDefaultAsync(item => item.Id == id, ct) ?? throw new AppException(404, "Batch not found.");
        if (await _db.Courses.AnyAsync(course => course.BatchId == id, ct))
            throw new AppException(409, "This batch still has courses. Remove its courses before deleting the batch.");
        _db.Batches.Remove(batch);
        await _db.SaveChangesAsync(ct);
        await Log(actor, $"Deleted batch {batch.BatchNumber}", ct);
    }

    public async Task<object> CourseAsync(Guid id, CancellationToken ct)
    {
        var course = await _db.Courses.AsNoTracking().FirstOrDefaultAsync(item => item.Id == id, ct) ?? throw new AppException(404, "Course not found.");
        var batch = await _db.Batches.AsNoTracking().FirstOrDefaultAsync(item => item.Id == course.BatchId, ct) ?? throw new AppException(404, "Batch not found.");
        var modules = await ModuleListAsync(course.Id, ct);
        var sectionIds = modules.Select(item => (Guid)item.GetType().GetProperty("id")!.GetValue(item)!).ToList();
        var studentCount = await _db.Enrollments.Where(item => sectionIds.Contains(item.SectionId)).Select(item => item.StudentId).Distinct().CountAsync(ct);
        return new
        {
            id = course.Id,
            batch = new { id = batch.Id, num = batch.BatchNumber, name = batch.Name ?? "" },
            name = course.Name,
            cat = course.Category,
            desc = course.Description ?? "",
            modules,
            students = studentCount
        };
    }

    public async Task<object> CreateCourseAsync(Guid actor, Guid batchId, CourseInput input, CancellationToken ct)
    {
        if (!await _db.Batches.AnyAsync(batch => batch.Id == batchId, ct)) throw new AppException(404, "Batch not found.");
        var values = await ValidateCourseAsync(batchId, input, null, ct);
        var now = DateTimeOffset.UtcNow;
        var course = new Course { Id = Guid.NewGuid(), BatchId = batchId, Name = values.Name, Category = values.Cat, Description = values.Desc, CreatedAt = now, UpdatedAt = now };
        _db.Courses.Add(course);
        await _db.SaveChangesAsync(ct);
        await Log(actor, $"Created course {course.Name}", ct);
        return await CourseAsync(course.Id, ct);
    }

    public async Task<object> UpdateCourseAsync(Guid actor, Guid id, CourseInput input, CancellationToken ct)
    {
        var course = await _db.Courses.FirstOrDefaultAsync(item => item.Id == id, ct) ?? throw new AppException(404, "Course not found.");
        var values = await ValidateCourseAsync(course.BatchId, input, id, ct);
        course.Name = values.Name;
        course.Category = values.Cat;
        course.Description = values.Desc;
        course.UpdatedAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(ct);
        await Log(actor, $"Updated course {course.Name}", ct);
        return await CourseAsync(id, ct);
    }

    public async Task DeleteCourseAsync(Guid actor, Guid id, CancellationToken ct)
    {
        var course = await _db.Courses.FirstOrDefaultAsync(item => item.Id == id, ct) ?? throw new AppException(404, "Course not found.");
        if (await _db.Sections.AnyAsync(section => section.CourseId == id, ct))
            throw new AppException(409, "This course still has modules. Remove its modules before deleting the course.");
        _db.Courses.Remove(course);
        await _db.SaveChangesAsync(ct);
        await Log(actor, $"Deleted course {course.Name}", ct);
    }

    public async Task<object> ModuleAsync(Guid id, CancellationToken ct)
    {
        var section = await _db.Sections.AsNoTracking().FirstOrDefaultAsync(item => item.Id == id, ct) ?? throw new AppException(404, "Module not found.");
        var course = await _db.Courses.AsNoTracking().FirstAsync(item => item.Id == section.CourseId, ct);
        var batch = await _db.Batches.AsNoTracking().FirstAsync(item => item.Id == course.BatchId, ct);
        var teacher = section.TeacherId is null ? null : await _db.Teachers.AsNoTracking().Include(item => item.Account).FirstOrDefaultAsync(item => item.Id == section.TeacherId, ct);
        var data = (await ModuleListAsync(course.Id, ct)).First(item => (Guid)item.GetType().GetProperty("id")!.GetValue(item)! == id);
        return new
        {
            id = section.Id,
            name = section.Name,
            desc = section.Description ?? "",
            cap = section.Capacity ?? 0,
            course = new { id = course.Id, name = course.Name, cat = course.Category },
            batch = new { id = batch.Id, num = batch.BatchNumber, name = batch.Name ?? "" },
            teacher = teacher is null ? null : new { id = teacher.Id, name = teacher.Name, email = teacher.Account?.Email ?? "", spec = teacher.Specialty ?? "" },
            students = data.GetType().GetProperty("students")!.GetValue(data),
            roster = data.GetType().GetProperty("roster")!.GetValue(data)
        };
    }

    public async Task<object> CreateModuleAsync(Guid actor, Guid courseId, ModuleInput input, CancellationToken ct)
    {
        if (!await _db.Courses.AnyAsync(course => course.Id == courseId, ct)) throw new AppException(404, "Course not found.");
        var values = await ValidateModuleAsync(courseId, input, null, ct);
        var now = DateTimeOffset.UtcNow;
        var section = new Section { Id = Guid.NewGuid(), CourseId = courseId, Name = values.Name, Description = values.Desc, Capacity = values.Cap, CreatedAt = now, UpdatedAt = now };
        _db.Sections.Add(section);
        await _db.SaveChangesAsync(ct);
        await Log(actor, $"Created module {section.Name}", ct);
        return await ModuleAsync(section.Id, ct);
    }

    public async Task<object> UpdateModuleAsync(Guid actor, Guid id, ModuleInput input, CancellationToken ct)
    {
        var section = await _db.Sections.FirstOrDefaultAsync(item => item.Id == id, ct) ?? throw new AppException(404, "Module not found.");
        var values = await ValidateModuleAsync(section.CourseId, input, id, ct);
        var enrolled = await _db.Enrollments.CountAsync(item => item.SectionId == id, ct);
        if (values.Cap is int cap && cap < enrolled)
            throw new AppException(422, "Check the module details and try again.", new Dictionary<string, string> { ["cap"] = "Capacity cannot be below current enrollment." });
        section.Name = values.Name;
        section.Description = values.Desc;
        section.Capacity = values.Cap;
        section.UpdatedAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(ct);
        await Log(actor, $"Updated module {section.Name}", ct);
        return await ModuleAsync(id, ct);
    }

    public async Task AssignTeacherAsync(Guid actor, Guid moduleId, Guid? teacherId, CancellationToken ct)
    {
        var section = await _db.Sections.FirstOrDefaultAsync(item => item.Id == moduleId, ct) ?? throw new AppException(404, "Module not found.");
        if (teacherId is null)
        {
            section.TeacherId = null;
        }
        else
        {
            var teacher = await _db.Teachers.FirstOrDefaultAsync(item => item.Id == teacherId && item.Active, ct) ?? throw new AppException(404, "Active teacher not found.");
            section.TeacherId = teacher.Id;
        }
        section.UpdatedAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(ct);
        await Log(actor, "Updated module teacher", ct);
    }

    public async Task EnrollAsync(Guid actor, Guid moduleId, IReadOnlyList<Guid> studentIds, CancellationToken ct)
    {
        var section = await _db.Sections.FirstOrDefaultAsync(item => item.Id == moduleId, ct) ?? throw new AppException(404, "Module not found.");
        if (studentIds.Count == 0) throw new AppException(422, "Select at least one student.", new Dictionary<string, string> { ["students"] = "Select at least one student." });
        var unique = studentIds.Distinct().ToList();
        var known = await _db.Students.Where(student => unique.Contains(student.Id)).Select(student => student.Id).ToListAsync(ct);
        if (known.Count != unique.Count) throw new AppException(422, "One or more selected students are unavailable.", new Dictionary<string, string> { ["students"] = "One or more selected students are unavailable." });
        var current = await _db.Enrollments.Where(item => item.SectionId == moduleId).Select(item => item.StudentId).ToListAsync(ct);
        var adding = unique.Where(id => !current.Contains(id)).ToList();
        var settings = await SettingsRow(ct);
        if (settings.EnforceSeatCapacity && section.Capacity is int cap && current.Count + adding.Count > cap)
            throw new AppException(422, $"Only {Math.Max(0, cap - current.Count)} seat(s) remain in this module.", new Dictionary<string, string> { ["students"] = $"Only {Math.Max(0, cap - current.Count)} seat(s) remain in this module." });
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        foreach (var studentId in adding)
            _db.Enrollments.Add(new Enrollment { SectionId = moduleId, StudentId = studentId, EnrolledOn = today, CreatedAt = DateTimeOffset.UtcNow });
        await _db.SaveChangesAsync(ct);
        await Log(actor, $"Enrolled {adding.Count} student(s)", ct);
    }

    public async Task UnenrollAsync(Guid actor, Guid moduleId, Guid studentId, CancellationToken ct)
    {
        var enrollment = await _db.Enrollments.FirstOrDefaultAsync(item => item.SectionId == moduleId && item.StudentId == studentId, ct)
            ?? throw new AppException(404, "Enrollment not found.");
        _db.Enrollments.Remove(enrollment);
        await _db.SaveChangesAsync(ct);
        await Log(actor, "Removed a student from a module", ct);
    }

    public async Task DeleteModuleAsync(Guid actor, Guid id, CancellationToken ct)
    {
        var section = await _db.Sections.FirstOrDefaultAsync(item => item.Id == id, ct) ?? throw new AppException(404, "Module not found.");
        if (await _db.Enrollments.AnyAsync(item => item.SectionId == id, ct))
            throw new AppException(409, "Remove enrolled students before deleting this module.");
        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        await _db.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM quiz_attempts WHERE quiz_id IN (SELECT id FROM quizzes WHERE section_id = {id})", ct);
        await _db.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM submissions WHERE assignment_id IN (SELECT id FROM assignments WHERE section_id = {id})", ct);
        await _db.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM attendance_records WHERE section_id = {id}", ct);
        await _db.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM teacher_announcements WHERE section_id = {id}", ct);
        await _db.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM class_sessions WHERE section_id = {id}", ct);
        await _db.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM assignments WHERE section_id = {id}", ct);
        await _db.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM quizzes WHERE section_id = {id}", ct);
        await _db.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM materials WHERE lesson_id IN (SELECT id FROM lessons WHERE section_id = {id})", ct);
        await _db.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM lessons WHERE section_id = {id}", ct);
        _db.Sections.Remove(section);
        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        await Log(actor, $"Deleted module {section.Name}", ct);
    }

    public async Task<object> StudentsAsync(CancellationToken ct)
    {
        var students = await _db.Students.AsNoTracking().Include(student => student.Account).OrderBy(student => student.Name).ToListAsync(ct);
        var enrollments = await _db.Enrollments.AsNoTracking().ToListAsync(ct);
        var sections = await _db.Sections.AsNoTracking().ToListAsync(ct);
        var courses = await _db.Courses.AsNoTracking().ToListAsync(ct);
        var batches = await _db.Batches.AsNoTracking().ToListAsync(ct);
        return students.Select(student => StudentView(student, enrollments, sections, courses, batches)).ToList();
    }

    public async Task<object> StudentAsync(Guid id, CancellationToken ct)
    {
        var student = await _db.Students.AsNoTracking().Include(item => item.Account).FirstOrDefaultAsync(item => item.Id == id, ct) ?? throw new AppException(404, "Student not found.");
        var enrollments = await _db.Enrollments.AsNoTracking().Where(item => item.StudentId == id).ToListAsync(ct);
        var sections = await _db.Sections.AsNoTracking().ToListAsync(ct);
        var courses = await _db.Courses.AsNoTracking().ToListAsync(ct);
        var batches = await _db.Batches.AsNoTracking().ToListAsync(ct);
        var view = StudentView(student, enrollments, sections, courses, batches);
        var invoices = await _db.Invoices.AsNoTracking().Where(invoice => invoice.StudentId == id).OrderByDescending(invoice => invoice.IssuedOn).ToListAsync(ct);
        return new
        {
            view.id,
            view.code,
            view.name,
            view.email,
            view.status,
            view.attendance,
            view.track,
            view.added,
            view.modules,
            invoices = invoices.Select(invoice => new { id = invoice.InvoiceNumber, title = invoice.Description, amount = invoice.Amount, status = invoice.Status, date = Iso(invoice.IssuedOn) })
        };
    }

    public async Task<object> UpdateStudentAsync(Guid actor, Guid id, StudentUpdate input, CancellationToken ct)
    {
        var student = await _db.Students.Include(item => item.Account).FirstOrDefaultAsync(item => item.Id == id, ct) ?? throw new AppException(404, "Student not found.");
        var errors = new Dictionary<string, string>();
        var name = Require(input.Name, 120, "name", "Enter a name of 1 to 120 characters.", errors);
        var email = (input.Email ?? "").Trim().ToLowerInvariant();
        if (!IsEmail(email)) errors["email"] = "Enter a valid email address.";
        var status = (input.Status ?? "").Trim();
        if (!new[] { "Active", "Pending Fee", "Pending Verification", "On Leave", "Graduated" }.Contains(status)) errors["status"] = "Choose a valid student status.";
        if (input.Attendance is < 0 or > 100) errors["att"] = "Enter an attendance percentage from 0 to 100.";
        if (errors.Count == 0 && await _db.Accounts.AnyAsync(account => account.Id != student.AccountId && account.Email.ToLower() == email, ct))
            errors["email"] = "This email is already used.";
        if (errors.Count > 0) throw new AppException(422, "Check the student details and try again.", errors);
        student.Name = name;
        student.Status = status;
        student.Track = string.IsNullOrWhiteSpace(input.Track) ? null : input.Track.Trim();
        student.AttendancePercent = input.Attendance;
        student.UpdatedAt = DateTimeOffset.UtcNow;
        if (student.Account is not null)
        {
            student.Account.Email = email;
            student.Account.Active = status is "Active" or "Pending Fee" or "On Leave" or "Graduated" or "Pending Verification";
            student.Account.UpdatedAt = DateTimeOffset.UtcNow;
        }
        await _db.SaveChangesAsync(ct);
        await Log(actor, $"Updated student {student.Name}", ct);
        return await StudentAsync(id, ct);
    }

    public async Task ApproveStudentAsync(Guid actor, Guid id, CancellationToken ct)
    {
        var student = await _db.Students.FirstOrDefaultAsync(item => item.Id == id, ct) ?? throw new AppException(404, "Student not found.");
        student.Status = "Active";
        student.UpdatedAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(ct);
        await Log(actor, $"Approved student {student.Name}", ct);
    }

    public async Task DeleteStudentAsync(Guid actor, Guid id, CancellationToken ct)
    {
        var student = await _db.Students.FirstOrDefaultAsync(item => item.Id == id, ct) ?? throw new AppException(404, "Student not found.");
        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        await _db.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM quiz_attempts WHERE student_id = {id}", ct);
        await _db.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM submissions WHERE student_id = {id}", ct);
        await _db.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM attendance_entries WHERE student_id = {id}", ct);
        await _db.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM enrollments WHERE student_id = {id}", ct);
        await _db.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM invoices WHERE student_id = {id}", ct);
        await _db.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM messages WHERE student_id = {id}", ct);
        await _db.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM meeting_invitations WHERE student_id = {id}", ct);
        await _db.Database.ExecuteSqlInterpolatedAsync($"UPDATE demo_registrations SET student_id = NULL WHERE student_id = {id}", ct);
        var accountId = student.AccountId;
        _db.Students.Remove(student);
        await _db.SaveChangesAsync(ct);
        await _db.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM accounts WHERE id = {accountId}", ct);
        await tx.CommitAsync(ct);
        await Log(actor, $"Deleted student {student.Name}", ct);
    }

    public async Task<object> TeachersAsync(CancellationToken ct)
    {
        var teachers = await _db.Teachers.AsNoTracking().Include(teacher => teacher.Account).OrderBy(teacher => teacher.Name).ToListAsync(ct);
        var sections = await _db.Sections.AsNoTracking().ToListAsync(ct);
        var courses = await _db.Courses.AsNoTracking().ToListAsync(ct);
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var sessions = await _db.ClassSessions.AsNoTracking().Where(session => session.SessionDate >= today).ToListAsync(ct);
        var meetings = await _db.Meetings.AsNoTracking()
            .Where(meeting => meeting.SectionId != null && meeting.MeetingDate >= today && meeting.Status != "Cancelled" && meeting.Status != "Completed")
            .ToListAsync(ct);
        return teachers.Select(teacher =>
        {
            var modules = sections.Where(section => section.TeacherId == teacher.Id).Select(section => new
            {
                id = section.Id,
                name = section.Name,
                course = courses.FirstOrDefault(course => course.Id == section.CourseId)?.Name ?? ""
            }).ToList();
            var moduleIds = modules.Select(module => module.id).ToHashSet();
            return new
            {
                id = teacher.Id,
                name = teacher.Name,
                email = teacher.Account?.Email ?? "",
                role = teacher.JobTitle ?? "Instructor",
                spec = teacher.Specialty ?? "",
                type = teacher.EmploymentType,
                fid = teacher.FacultyCode ?? "",
                on = teacher.Active ? 1 : 0,
                active = teacher.Active,
                modules,
                upcomingClasses = sessions.Count(session => moduleIds.Contains(session.SectionId))
                    + meetings.Count(meeting => meeting.SectionId is Guid sectionId && moduleIds.Contains(sectionId))
            };
        }).ToList();
    }

    public async Task<object> UpdateTeacherAsync(Guid actor, Guid id, TeacherUpdate input, CancellationToken ct)
    {
        var teacher = await _db.Teachers.Include(item => item.Account).FirstOrDefaultAsync(item => item.Id == id, ct) ?? throw new AppException(404, "Teacher not found.");
        var errors = new Dictionary<string, string>();
        var name = Require(input.Name, 120, "name", "Enter a name of 1 to 120 characters.", errors);
        var email = (input.Email ?? "").Trim().ToLowerInvariant();
        if (!IsEmail(email)) errors["email"] = "Enter a valid email address.";
        var role = Require(input.Role, 100, "role", "Enter a role of 1 to 100 characters.", errors);
        var spec = Require(input.Spec, 120, "spec", "Enter a specialization of 1 to 120 characters.", errors);
        var type = (input.Type ?? "").Trim();
        if (type is not ("Full-time" or "Visiting")) errors["type"] = "Choose Full-time or Visiting.";
        if (errors.Count == 0 && await _db.Accounts.AnyAsync(account => account.Id != teacher.AccountId && account.Email.ToLower() == email, ct))
            errors["email"] = "This email is already used.";
        if (errors.Count > 0) throw new AppException(422, "Check the teacher details and try again.", errors);
        teacher.Name = name;
        teacher.JobTitle = role;
        teacher.Specialty = spec;
        teacher.EmploymentType = type;
        teacher.UpdatedAt = DateTimeOffset.UtcNow;
        if (teacher.Account is not null)
        {
            teacher.Account.Email = email;
            teacher.Account.UpdatedAt = DateTimeOffset.UtcNow;
        }
        await _db.SaveChangesAsync(ct);
        await Log(actor, $"Updated teacher {teacher.Name}", ct);
        var teachers = await TeachersAsync(ct) as IEnumerable<object> ?? [];
        return teachers.First(item => (Guid)item.GetType().GetProperty("id")!.GetValue(item)! == id);
    }

    public async Task SetTeacherActiveAsync(Guid actor, Guid id, bool active, CancellationToken ct)
    {
        var teacher = await _db.Teachers.Include(item => item.Account).FirstOrDefaultAsync(item => item.Id == id, ct) ?? throw new AppException(404, "Teacher not found.");
        if (!active && await _db.Sections.AnyAsync(section => section.TeacherId == id, ct))
            throw new AppException(409, "Reassign this teacher’s modules before deactivating them.");
        teacher.Active = active;
        teacher.UpdatedAt = DateTimeOffset.UtcNow;
        if (teacher.Account is not null)
        {
            teacher.Account.Active = active;
            teacher.Account.UpdatedAt = DateTimeOffset.UtcNow;
        }
        await _db.SaveChangesAsync(ct);
        await Log(actor, active ? $"Activated teacher {teacher.Name}" : $"Deactivated teacher {teacher.Name}", ct);
    }

    public async Task<object> AllModulesAsync(CancellationToken ct)
    {
        var sections = await _db.Sections.AsNoTracking().ToListAsync(ct);
        var courses = await _db.Courses.AsNoTracking().ToListAsync(ct);
        var batches = await _db.Batches.AsNoTracking().ToListAsync(ct);
        var teachers = await _db.Teachers.AsNoTracking().ToListAsync(ct);
        return sections.Select(section =>
        {
            var course = courses.FirstOrDefault(item => item.Id == section.CourseId);
            var batch = batches.FirstOrDefault(item => item.Id == course?.BatchId);
            return new
            {
                id = section.Id,
                name = section.Name,
                courseName = course?.Name ?? "",
                batchNum = batch?.BatchNumber,
                teacherName = teachers.FirstOrDefault(item => item.Id == section.TeacherId)?.Name ?? ""
            };
        }).ToList();
    }

    public async Task<object> SessionsAsync(CancellationToken ct)
    {
        var sessions = await _db.ClassSessions.AsNoTracking().ToListAsync(ct);
        var meetings = await _db.Meetings.AsNoTracking()
            .Where(meeting => meeting.SectionId != null && meeting.Status != "Cancelled")
            .ToListAsync(ct);
        var sections = await _db.Sections.AsNoTracking().ToListAsync(ct);
        var courses = await _db.Courses.AsNoTracking().ToListAsync(ct);
        var teachers = await _db.Teachers.AsNoTracking().ToListAsync(ct);
        var rows = sessions.Select(session =>
        {
            var section = sections.FirstOrDefault(item => item.Id == session.SectionId);
            var course = courses.FirstOrDefault(item => item.Id == section?.CourseId);
            var teacher = teachers.FirstOrDefault(item => item.Id == section?.TeacherId);
            return new
            {
                id = session.Id,
                kind = "schedule",
                topic = session.Topic,
                section = session.SectionId,
                date = Iso(session.SessionDate),
                time = session.StartsAt.ToString("HH:mm"),
                mins = session.DurationMinutes,
                link = session.MeetingUrl ?? "",
                status = "Scheduled",
                moduleName = section?.Name ?? "",
                courseName = course?.Name ?? "",
                teacherName = teacher?.Name ?? "",
                modulePath = section is null || course is null ? "" : $"{course.Name} · {section.Name}"
            };
        }).ToList();
        rows.AddRange(meetings.Select(meeting =>
        {
            var section = sections.FirstOrDefault(item => item.Id == meeting.SectionId);
            var course = courses.FirstOrDefault(item => item.Id == section?.CourseId);
            var teacher = teachers.FirstOrDefault(item => item.Id == section?.TeacherId);
            return new
            {
                id = meeting.Id,
                kind = "meeting",
                topic = meeting.Title,
                section = meeting.SectionId ?? Guid.Empty,
                date = Iso(meeting.MeetingDate),
                time = meeting.StartsAt.ToString("HH:mm"),
                mins = meeting.DurationMinutes,
                link = "",
                status = meeting.Status,
                moduleName = section?.Name ?? "",
                courseName = course?.Name ?? "",
                teacherName = teacher?.Name ?? "",
                modulePath = section is null || course is null ? "" : $"{course.Name} · {section.Name}"
            };
        }));
        return rows.OrderBy(item => item.date + item.time).ToList();
    }

    public async Task<object> ScheduleSessionAsync(Guid actor, SessionInput input, CancellationToken ct)
    {
        var errors = new Dictionary<string, string>();
        var topic = Require(input.Topic, 120, "topic", "Enter a topic of 1 to 120 characters.", errors);
        if (!Guid.TryParse(input.Section, out var sectionId)) errors["section"] = "Choose a module.";
        if (!DateOnly.TryParse(input.Date, out var date)) errors["date"] = "Enter a valid date.";
        else if (date < DateOnly.FromDateTime(DateTime.UtcNow)) errors["date"] = "Date cannot be in the past.";
        if (!TimeOnly.TryParse(input.Time, out var time)) errors["time"] = "Enter a valid time.";
        if (input.Mins is < 1 or > 600) errors["mins"] = "Enter a duration from 1 to 600 minutes.";
        var link = (input.Link ?? "").Trim();
        if (link.Length > 0 && !IsHttp(link)) errors["link"] = "Enter an http(s) URL.";
        var section = sectionId == Guid.Empty ? null : await _db.Sections.FirstOrDefaultAsync(item => item.Id == sectionId, ct);
        if (section is null) errors["section"] = "Choose a module.";
        if (errors.Count == 0 && section?.TeacherId is Guid teacherId)
        {
            var sameDay = await _db.ClassSessions.Where(session => session.SessionDate == date).ToListAsync(ct);
            var teacherSections = await _db.Sections.Where(item => item.TeacherId == teacherId).Select(item => item.Id).ToListAsync(ct);
            var start = time.ToTimeSpan();
            var end = start.Add(TimeSpan.FromMinutes(input.Mins));
            if (sameDay.Any(session => teacherSections.Contains(session.SectionId) && start < session.StartsAt.ToTimeSpan().Add(TimeSpan.FromMinutes(session.DurationMinutes)) && session.StartsAt.ToTimeSpan() < end))
                errors["time"] = "This teacher already has an overlapping class scheduled at that time.";
        }
        if (errors.Count > 0) throw new AppException(422, "Check the class details and try again.", errors);
        var now = DateTimeOffset.UtcNow;
        var created = new ClassSession
        {
            Id = Guid.NewGuid(),
            SectionId = section!.Id,
            Topic = topic,
            SessionDate = date,
            StartsAt = time,
            DurationMinutes = input.Mins,
            MeetingUrl = link.Length == 0 ? null : link,
            CreatedAt = now,
            UpdatedAt = now
        };
        _db.ClassSessions.Add(created);
        await _db.SaveChangesAsync(ct);
        await Log(actor, $"Scheduled class {topic}", ct);
        return (await SessionsAsync(ct) as IEnumerable<object>)!.First(item => (Guid)item.GetType().GetProperty("id")!.GetValue(item)! == created.Id);
    }

    public async Task DeleteSessionAsync(Guid actor, Guid id, CancellationToken ct)
    {
        var session = await _db.ClassSessions.FirstOrDefaultAsync(item => item.Id == id, ct);
        if (session is not null)
        {
            _db.ClassSessions.Remove(session);
            await _db.SaveChangesAsync(ct);
            await Log(actor, $"Cancelled class {session.Topic}", ct);
            return;
        }
        var meeting = await _db.Meetings.FirstOrDefaultAsync(item => item.Id == id && item.SectionId != null, ct)
            ?? throw new AppException(404, "Live class not found.");
        await CancelMeetingAsync(actor, meeting.Id, ct);
    }

    public async Task<object> DemosAsync(CancellationToken ct) =>
        (await _db.DemoRegistrations.AsNoTracking().OrderByDescending(demo => demo.RegisteredOn).ToListAsync(ct))
        .Select(demo => new { id = demo.Id, name = demo.Name, email = demo.Email, phone = demo.Phone ?? "", track = demo.Track ?? "", exp = demo.Experience ?? "", status = demo.Status, on = Iso(demo.RegisteredOn) })
        .ToList();

    public async Task SetDemoStatusAsync(Guid actor, Guid id, string? status, CancellationToken ct)
    {
        var demo = await _db.DemoRegistrations.FirstOrDefaultAsync(item => item.Id == id, ct) ?? throw new AppException(404, "Demo registration not found.");
        if (status is not ("Pending" or "Approved" or "Contacted" or "Rejected" or "Enrolled"))
            throw new AppException(422, "Choose a valid registration status.", new Dictionary<string, string> { ["status"] = "Choose a valid registration status." });
        demo.Status = status;
        demo.UpdatedAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(ct);
        await Log(actor, $"Set demo registration to {status}", ct);
    }

    public async Task<object> ConvertDemoAsync(string? token, Guid id, ConvertDemoInput input, CancellationToken ct)
    {
        var demo = await _db.DemoRegistrations.FirstOrDefaultAsync(item => item.Id == id, ct) ?? throw new AppException(404, "Demo registration not found.");
        if (demo.Status != "Approved") throw new AppException(409, "Approve this registration before converting it to a student.");
        Guid? sectionId = Guid.TryParse(input.SectionId, out var parsed) ? parsed : null;
        if (!string.IsNullOrWhiteSpace(input.SectionId) && sectionId is null) throw new AppException(404, "Module not found.");
        if (sectionId is Guid moduleId)
        {
            var section = await _db.Sections.FirstOrDefaultAsync(item => item.Id == moduleId, ct) ?? throw new AppException(404, "Module not found.");
            var settings = await SettingsRow(ct);
            var enrolled = await _db.Enrollments.CountAsync(item => item.SectionId == moduleId, ct);
            if (settings.EnforceSeatCapacity && section.Capacity is int cap && enrolled >= cap)
                throw new AppException(422, "That module is full.", new Dictionary<string, string> { ["section"] = "That module is full." });
        }
        var created = await _accounts.CreateStudentAsync(token, new CreateStudentAccount(demo.Name, demo.Email, input.Password, input.ConfirmPassword, demo.Track, "Active"), ct);
        var student = await _db.Students.FirstAsync(item => item.AccountId == created.Id, ct);
        if (sectionId is Guid enrollId)
            _db.Enrollments.Add(new Enrollment { SectionId = enrollId, StudentId = student.Id, EnrolledOn = DateOnly.FromDateTime(DateTime.UtcNow), CreatedAt = DateTimeOffset.UtcNow });
        demo.Status = "Enrolled";
        demo.StudentId = student.Id;
        demo.UpdatedAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(ct);
        return created;
    }

    public async Task<object> DemoSessionsAsync(CancellationToken ct)
    {
        var sessions = await _db.DemoSessions.AsNoTracking().ToListAsync(ct);
        var teachers = await _db.Teachers.AsNoTracking().ToListAsync(ct);
        return sessions.Select(session => new
        {
            id = session.Id,
            title = session.Title,
            date = Iso(session.SessionDate),
            time = session.StartsAt.ToString("HH:mm"),
            cap = session.Capacity,
            reg = session.RegisteredCount,
            lead = session.TeacherId,
            leadName = teachers.FirstOrDefault(teacher => teacher.Id == session.TeacherId)?.Name ?? "",
            room = session.Room ?? "",
            link = session.MeetingUrl ?? "",
            track = session.Track ?? ""
        }).OrderBy(item => item.date + item.time).ToList();
    }

    public async Task CreateDemoSessionAsync(Guid actor, DemoSessionInput input, CancellationToken ct)
    {
        var errors = new Dictionary<string, string>();
        var title = Require(input.Title, 120, "title", "Enter a title of 1 to 120 characters.", errors);
        if (!DateOnly.TryParse(input.Date, out var date) || date < DateOnly.FromDateTime(DateTime.UtcNow)) errors["date"] = "Choose a valid date that is not in the past.";
        if (!TimeOnly.TryParse(input.Time, out var time)) errors["time"] = "Enter a valid time.";
        if (input.Cap < 1) errors["cap"] = "Enter a positive capacity.";
        Guid? lead = Guid.TryParse(input.Lead, out var leadId) ? leadId : null;
        if (!string.IsNullOrWhiteSpace(input.Lead) && (lead is null || !await _db.Teachers.AnyAsync(teacher => teacher.Id == lead && teacher.Active, ct)))
            errors["lead"] = "Choose an active instructor.";
        var link = (input.Link ?? "").Trim();
        if (link.Length > 0 && !IsHttp(link)) errors["link"] = "Enter an http(s) URL.";
        if (errors.Count > 0) throw new AppException(422, "Check the demo session and try again.", errors);
        var now = DateTimeOffset.UtcNow;
        _db.DemoSessions.Add(new DemoSession
        {
            Id = Guid.NewGuid(),
            Title = title,
            SessionDate = date,
            StartsAt = time,
            Capacity = input.Cap,
            TeacherId = lead,
            Room = string.IsNullOrWhiteSpace(input.Room) ? null : input.Room.Trim(),
            MeetingUrl = link.Length == 0 ? null : link,
            Track = "Technical Track",
            CreatedAt = now,
            UpdatedAt = now
        });
        await _db.SaveChangesAsync(ct);
        await Log(actor, $"Scheduled demo session {title}", ct);
    }

    public async Task CancelDemoSessionAsync(Guid actor, Guid id, CancellationToken ct)
    {
        var session = await _db.DemoSessions.FirstOrDefaultAsync(item => item.Id == id, ct) ?? throw new AppException(404, "Demo session not found.");
        _db.DemoSessions.Remove(session);
        await _db.SaveChangesAsync(ct);
        await Log(actor, $"Cancelled demo session {session.Title}", ct);
    }

    public async Task<object> InvoicesAsync(CancellationToken ct) =>
        (await _db.Invoices.AsNoTracking().OrderByDescending(invoice => invoice.IssuedOn).ToListAsync(ct))
        .Select(InvoiceView).ToList();

    public async Task<object> CreateInvoiceAsync(Guid actor, InvoiceInput input, CancellationToken ct)
    {
        var errors = new Dictionary<string, string>();
        var who = Require(input.Who, 120, "who", "Enter the recipient name.", errors);
        var what = Require(input.What, 200, "what", "Enter a description of 1 to 200 characters.", errors);
        if (input.Amt <= 0 || input.Amt >= 10000000) errors["amt"] = "Enter an amount greater than 0 and below 10,000,000.";
        var student = await _db.Students.FirstOrDefaultAsync(item => item.Name.ToLower() == who.ToLower(), ct);
        var teacher = student is null ? await _db.Teachers.FirstOrDefaultAsync(item => item.Name.ToLower() == who.ToLower(), ct) : null;
        if (student is null && teacher is null) errors["who"] = "Enter the exact name of a student or teacher.";
        if (errors.Count > 0) throw new AppException(422, "Check the invoice and try again.", errors);
        var count = await _db.Invoices.CountAsync(ct);
        var invoice = new Invoice
        {
            Id = Guid.NewGuid(),
            InvoiceNumber = $"INV-{1000 + count + 1}",
            Direction = student is null ? "payable" : "receivable",
            StudentId = student?.Id,
            TeacherId = teacher?.Id,
            CounterpartyName = who,
            Description = what,
            Amount = input.Amt,
            Status = "Pending",
            IssuedOn = DateOnly.FromDateTime(DateTime.UtcNow),
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow
        };
        _db.Invoices.Add(invoice);
        await _db.SaveChangesAsync(ct);
        await Log(actor, $"Created invoice {invoice.InvoiceNumber}", ct);
        return InvoiceView(invoice);
    }

    public async Task SetInvoiceStatusAsync(Guid actor, Guid id, string? status, CancellationToken ct)
    {
        var invoice = await _db.Invoices.FirstOrDefaultAsync(item => item.Id == id, ct) ?? throw new AppException(404, "Invoice not found.");
        if (status == "Paid" && invoice.Status == "Pending" && invoice.Direction == "receivable") invoice.Status = "Paid";
        else if (status == "Refunded" && invoice.Status == "Paid" && invoice.Direction == "receivable") invoice.Status = "Refunded";
        else if (status == "Processed" && invoice.Status == "Pending" && invoice.Direction == "payable") invoice.Status = "Processed";
        else throw new AppException(409, "This invoice cannot be changed to that status.");
        invoice.UpdatedAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(ct);
        await Log(actor, $"Marked invoice {invoice.InvoiceNumber} {invoice.Status}", ct);
    }

    public async Task<object> AnnouncementsAsync(CancellationToken ct)
    {
        var items = await _db.Announcements.AsNoTracking().OrderByDescending(item => item.CreatedAt).ToListAsync(ct);
        var batches = await _db.Batches.AsNoTracking().ToListAsync(ct);
        return items.Select(item =>
        {
            var batch = batches.FirstOrDefault(value => value.Id == item.BatchId);
            var audience = item.AudienceType == "all" ? "All students" : item.AudienceType == "teachers" ? "All teachers" : batch is null ? "Unknown audience" : $"Batch {batch.BatchNumber}{(string.IsNullOrWhiteSpace(batch.Name) ? "" : " · " + batch.Name)}";
            return new { id = item.Id, aud = item.AudienceType == "batch" ? item.BatchId.ToString() : item.AudienceType, subj = item.Subject, msg = item.Message, t = item.CreatedAt.ToUnixTimeMilliseconds(), n = item.RecipientCount ?? 0, audience };
        }).ToList();
    }

    public async Task CreateAnnouncementAsync(Guid actor, AnnouncementInput input, CancellationToken ct)
    {
        var errors = new Dictionary<string, string>();
        var subject = Require(input.Subj, 120, "subj", "Enter a subject of 1 to 120 characters.", errors);
        var message = Require(input.Msg, 2000, "msg", "Enter a message of 1 to 2000 characters.", errors);
        var audience = (input.Aud ?? "").Trim();
        Guid? batchId = null;
        var audienceType = audience;
        if (audience is not ("all" or "teachers"))
        {
            if (!Guid.TryParse(audience, out var parsed) || !await _db.Batches.AnyAsync(batch => batch.Id == parsed, ct))
                errors["aud"] = "Choose an available audience.";
            else
            {
                audienceType = "batch";
                batchId = parsed;
            }
        }
        if (errors.Count > 0) throw new AppException(422, "Check the announcement and try again.", errors);
        var recipients = audienceType == "teachers"
            ? await _db.Teachers.CountAsync(teacher => teacher.Active, ct)
            : audienceType == "all"
                ? await _db.Students.CountAsync(ct)
                : await _db.Enrollments.Where(item => _db.Sections.Any(section => section.Id == item.SectionId && _db.Courses.Any(course => course.Id == section.CourseId && course.BatchId == batchId))).Select(item => item.StudentId).Distinct().CountAsync(ct);
        _db.Announcements.Add(new Announcement
        {
            Id = Guid.NewGuid(),
            AudienceType = audienceType,
            BatchId = batchId,
            Subject = subject,
            Message = message,
            RecipientCount = recipients,
            CreatedBy = actor,
            CreatedAt = DateTimeOffset.UtcNow
        });
        await _db.SaveChangesAsync(ct);
        await Log(actor, $"Sent announcement {subject}", ct);
    }

    public async Task<object> TeacherThreadsAsync(CancellationToken ct)
    {
        var teachers = await _db.Teachers.AsNoTracking().Include(teacher => teacher.Account).ToListAsync(ct);
        var messages = await _db.Messages.AsNoTracking().Where(message => message.ThreadType == "admin").ToListAsync(ct);
        return teachers.Where(teacher => teacher.Active || messages.Any(message => message.TeacherId == teacher.Id)).Select(teacher =>
        {
            var thread = messages.Where(message => message.TeacherId == teacher.Id).OrderBy(message => message.CreatedAt).ToList();
            var last = thread.LastOrDefault();
            return new
            {
                teacher = new { id = teacher.Id, name = teacher.Name, email = teacher.Account?.Email ?? "", role = teacher.JobTitle ?? "", active = teacher.Active },
                last = last is null ? null : new { body = last.Body.Length > 140 ? last.Body[..140] : last.Body, at = last.CreatedAt.ToUnixTimeMilliseconds(), from = last.Sender },
                unread = thread.Count(message => message.Sender == "teacher" && !message.ReadByRecipient)
            };
        }).OrderByDescending(item => item.unread > 0).ThenByDescending(item => item.last?.at ?? 0).ThenBy(item => item.teacher.name).ToList();
    }

    public async Task<object> TeacherThreadAsync(Guid teacherId, CancellationToken ct)
    {
        var teacher = await _db.Teachers.AsNoTracking().Include(item => item.Account).FirstOrDefaultAsync(item => item.Id == teacherId, ct) ?? throw new AppException(404, "Teacher not found.");
        var messages = await _db.Messages.Where(message => message.ThreadType == "admin" && message.TeacherId == teacherId).OrderBy(message => message.CreatedAt).ToListAsync(ct);
        foreach (var message in messages.Where(message => message.Sender == "teacher" && !message.ReadByRecipient)) message.ReadByRecipient = true;
        await _db.SaveChangesAsync(ct);
        return new
        {
            teacher = new { id = teacher.Id, name = teacher.Name, email = teacher.Account?.Email ?? "", role = teacher.JobTitle ?? "", active = teacher.Active },
            messages = messages.Select(MessageView)
        };
    }

    public async Task SendTeacherMessageAsync(Guid actor, Guid teacherId, string? body, CancellationToken ct)
    {
        if (!await _db.Teachers.AnyAsync(teacher => teacher.Id == teacherId, ct)) throw new AppException(404, "Teacher not found.");
        var text = RequireBody(body);
        _db.Messages.Add(new Message { Id = Guid.NewGuid(), ThreadType = "admin", TeacherId = teacherId, Sender = "admin", Body = text, CreatedAt = DateTimeOffset.UtcNow });
        await _db.SaveChangesAsync(ct);
        await Log(actor, "Sent a teacher message", ct);
    }

    public async Task<int> UnreadTeacherMessagesAsync(CancellationToken ct) =>
        await _db.Messages.CountAsync(message => message.ThreadType == "admin" && message.Sender == "teacher" && !message.ReadByRecipient, ct);

    public async Task<object> StudentThreadsAsync(CancellationToken ct)
    {
        var students = await _db.Students.AsNoTracking().Include(student => student.Account).ToListAsync(ct);
        var messages = await _db.Messages.AsNoTracking().Where(message => message.ThreadType == "admin-student").ToListAsync(ct);
        return students.Select(student =>
        {
            var thread = messages.Where(message => message.StudentId == student.Id).OrderBy(message => message.CreatedAt).ToList();
            var last = thread.LastOrDefault();
            return new
            {
                student = new { id = student.Id, name = student.Name, email = student.Account?.Email ?? "", status = student.Status },
                last = last is null ? null : new { body = last.Body.Length > 140 ? last.Body[..140] : last.Body, at = last.CreatedAt.ToUnixTimeMilliseconds(), from = last.Sender },
                unread = thread.Count(message => message.Sender == "student" && !message.ReadByRecipient)
            };
        }).OrderByDescending(item => item.unread > 0).ThenByDescending(item => item.last?.at ?? 0).ThenBy(item => item.student.name).ToList();
    }

    public async Task<object> StudentThreadAsync(Guid studentId, CancellationToken ct)
    {
        var student = await _db.Students.AsNoTracking().Include(item => item.Account).FirstOrDefaultAsync(item => item.Id == studentId, ct) ?? throw new AppException(404, "Student not found.");
        var messages = await _db.Messages.Where(message => message.ThreadType == "admin-student" && message.StudentId == studentId).OrderBy(message => message.CreatedAt).ToListAsync(ct);
        foreach (var message in messages.Where(message => message.Sender == "student" && !message.ReadByRecipient)) message.ReadByRecipient = true;
        await _db.SaveChangesAsync(ct);
        return new
        {
            student = new { id = student.Id, name = student.Name, email = student.Account?.Email ?? "", status = student.Status },
            messages = messages.Select(MessageView)
        };
    }

    public async Task SendStudentMessageAsync(Guid actor, Guid studentId, string? body, CancellationToken ct)
    {
        if (!await _db.Students.AnyAsync(student => student.Id == studentId, ct)) throw new AppException(404, "Student not found.");
        var text = RequireBody(body);
        _db.Messages.Add(new Message { Id = Guid.NewGuid(), ThreadType = "admin-student", StudentId = studentId, Sender = "admin", Body = text, CreatedAt = DateTimeOffset.UtcNow });
        await _db.SaveChangesAsync(ct);
        await Log(actor, "Sent a student message", ct);
    }

    public async Task<int> UnreadStudentMessagesAsync(CancellationToken ct) =>
        await _db.Messages.CountAsync(message => message.ThreadType == "admin-student" && message.Sender == "student" && !message.ReadByRecipient, ct);

    public async Task<object> MeetingsAsync(CancellationToken ct)
    {
        var meetings = await _db.Meetings.AsNoTracking().OrderByDescending(meeting => meeting.CreatedAt).ToListAsync(ct);
        var counts = await _db.MeetingParticipants.AsNoTracking().GroupBy(item => item.MeetingId).Select(group => new { group.Key, Count = group.Count() }).ToListAsync(ct);
        return meetings.Select(meeting => MeetingView(meeting, counts.FirstOrDefault(item => item.Key == meeting.Id)?.Count ?? 0)).ToList();
    }

    public async Task<object> MeetingOptionsAsync(CancellationToken ct)
    {
        var courses = await _db.Courses.AsNoTracking().ToListAsync(ct);
        var batches = await _db.Batches.AsNoTracking().ToListAsync(ct);
        var teachers = await _db.Teachers.AsNoTracking().Where(teacher => teacher.Active).ToListAsync(ct);
        return new
        {
            courses = courses.Select(course => new { id = course.Id, name = course.Name, batchName = batches.FirstOrDefault(batch => batch.Id == course.BatchId)?.Name ?? "" }),
            teachers = teachers.Select(teacher => new { id = teacher.Id, name = teacher.Name, role = teacher.JobTitle ?? "Instructor" })
        };
    }

    public async Task<object> CreateMeetingAsync(Guid actor, MeetingInput input, CancellationToken ct)
    {
        var errors = new Dictionary<string, string>();
        var title = Require(input.Title, 120, "title", "Enter a title of 1 to 120 characters.", errors);
        if (!DateOnly.TryParse(input.Date, out var date)) errors["date"] = "Enter a valid date.";
        else if (date < DateOnly.FromDateTime(DateTime.UtcNow)) errors["date"] = "Meeting date cannot be in the past.";
        if (!TimeOnly.TryParse(input.Time, out var time)) errors["time"] = "Enter a valid time.";
        if (input.Mins is < 15 or > 240) errors["mins"] = "Choose a duration from 15 to 240 minutes.";
        var courseIds = (input.Courses ?? []).Where(id => Guid.TryParse(id, out _)).Select(Guid.Parse).Distinct().ToList();
        var teacherIds = (input.Teachers ?? []).Where(id => Guid.TryParse(id, out _)).Select(Guid.Parse).Distinct().ToList();
        if (courseIds.Count != (input.Courses ?? []).Count) errors["courses"] = "Choose valid courses.";
        if (await _db.Courses.CountAsync(course => courseIds.Contains(course.Id), ct) != courseIds.Count) errors["courses"] = "Choose valid courses.";
        if (await _db.Teachers.CountAsync(teacher => teacherIds.Contains(teacher.Id) && teacher.Active, ct) != teacherIds.Count) errors["teachers"] = "Choose active teachers or faculty.";
        if (courseIds.Count == 0 && teacherIds.Count == 0) errors["audience"] = "Select at least one course or teacher/faculty member.";
        if (errors.Count > 0) throw new AppException(422, "Check the meeting details and try again.", errors);
        var sections = await _db.Sections.Where(section => courseIds.Contains(section.CourseId)).ToListAsync(ct);
        var sectionIds = sections.Select(section => section.Id).ToList();
        var studentIds = await _db.Enrollments.Where(item => sectionIds.Contains(item.SectionId)).Select(item => item.StudentId).Distinct().ToListAsync(ct);
        var courseNames = await _db.Courses.Where(course => courseIds.Contains(course.Id)).Select(course => course.Name).ToListAsync(ct);
        var teacherNames = await _db.Teachers.Where(teacher => teacherIds.Contains(teacher.Id)).Select(teacher => teacher.Name).ToListAsync(ct);
        var now = DateTimeOffset.UtcNow;
        var meeting = new Meeting
        {
            Id = Guid.NewGuid(),
            Title = title,
            MeetingDate = date,
            StartsAt = time,
            DurationMinutes = input.Mins,
            SectionId = sectionIds.FirstOrDefault() == Guid.Empty ? null : sectionIds.FirstOrDefault(),
            OrganizerAccountId = actor,
            OrganizerRole = "admin",
            Status = "Scheduled",
            AudienceLabel = string.Join(", ", courseNames.Concat(teacherNames)),
            CreatedAt = now,
            UpdatedAt = now
        };
        _db.Meetings.Add(meeting);
        foreach (var courseId in courseIds) _db.MeetingCourses.Add(new MeetingCourse { MeetingId = meeting.Id, CourseId = courseId });
        foreach (var studentId in studentIds) _db.MeetingInvitations.Add(new MeetingInvitation { Id = Guid.NewGuid(), MeetingId = meeting.Id, StudentId = studentId, CreatedAt = now });
        foreach (var teacherId in teacherIds)
        {
            _db.MeetingInvitations.Add(new MeetingInvitation { Id = Guid.NewGuid(), MeetingId = meeting.Id, TeacherId = teacherId, CreatedAt = now });
            _db.Messages.Add(new Message { Id = Guid.NewGuid(), ThreadType = "admin", TeacherId = teacherId, Sender = "admin", Body = $"Admin invited you to \"{title}\". Open the meeting from Messages when it is live.", MeetingId = meeting.Id, CreatedAt = now });
        }
        await _db.SaveChangesAsync(ct);
        await Log(actor, $"Created meeting {title}", ct);
        return MeetingView(meeting, 0);
    }

    public async Task<object> StartMeetingAsync(Guid actor, Guid id, CancellationToken ct)
    {
        var meeting = await RequireMeeting(id, ct);
        if (meeting.Status == "Scheduled")
        {
            meeting.Status = "Live";
            meeting.StartedAt = DateTimeOffset.UtcNow;
            meeting.UpdatedAt = DateTimeOffset.UtcNow;
            await _db.SaveChangesAsync(ct);
        }
        if (meeting.Status != "Live") throw new AppException(409, "This meeting is no longer live.");
        await JoinMeetingAsync(actor, id, ct);
        return await MeetingRoomAsync(id, ct);
    }

    public async Task<object> JoinMeetingAsync(Guid actor, Guid id, CancellationToken ct)
    {
        var meeting = await RequireMeeting(id, ct);
        if (meeting.Status != "Live") throw new AppException(409, "This meeting is not live.");
        var participant = await _db.MeetingParticipants.FirstOrDefaultAsync(item => item.MeetingId == id && item.AccountId == actor, ct);
        if (participant is null)
        {
            participant = new MeetingParticipant { Id = Guid.NewGuid(), MeetingId = id, AccountId = actor, Role = "admin", DisplayName = "Admin" };
            _db.MeetingParticipants.Add(participant);
            await _db.SaveChangesAsync(ct);
        }
        var open = await _db.MeetingPresences.AnyAsync(item => item.ParticipantId == participant.Id && item.LeftAt == null, ct);
        if (!open) _db.MeetingPresences.Add(new MeetingPresence { Id = Guid.NewGuid(), ParticipantId = participant.Id, JoinedAt = DateTimeOffset.UtcNow });
        await _db.SaveChangesAsync(ct);
        return await MeetingRoomAsync(id, ct);
    }

    public async Task LeaveMeetingAsync(Guid actor, Guid id, CancellationToken ct)
    {
        var participant = await _db.MeetingParticipants.FirstOrDefaultAsync(item => item.MeetingId == id && item.AccountId == actor, ct);
        if (participant is null) return;
        var open = await _db.MeetingPresences.Where(item => item.ParticipantId == participant.Id && item.LeftAt == null).ToListAsync(ct);
        foreach (var presence in open) presence.LeftAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(ct);
    }

    public async Task EndMeetingAsync(Guid actor, Guid id, CancellationToken ct)
    {
        var meeting = await RequireMeeting(id, ct);
        if (meeting.Status != "Live") throw new AppException(409, "Only a live meeting can be ended.");
        meeting.Status = "Completed";
        meeting.EndedAt = DateTimeOffset.UtcNow;
        meeting.UpdatedAt = DateTimeOffset.UtcNow;
        var participants = await _db.MeetingParticipants.Where(item => item.MeetingId == id).Select(item => item.Id).ToListAsync(ct);
        var open = await _db.MeetingPresences.Where(item => participants.Contains(item.ParticipantId) && item.LeftAt == null).ToListAsync(ct);
        foreach (var presence in open) presence.LeftAt = meeting.EndedAt;
        await MeetingAttendance.ApplyAsync(_db, meeting, ct);
        await _db.SaveChangesAsync(ct);
        await Log(actor, $"Ended meeting {meeting.Title}", ct);
    }

    public async Task CancelMeetingAsync(Guid actor, Guid id, CancellationToken ct)
    {
        var meeting = await RequireMeeting(id, ct);
        if (meeting.Status == "Live") throw new AppException(409, "End a live meeting before cancelling it.");
        if (meeting.Status == "Completed") throw new AppException(409, "A completed meeting cannot be cancelled.");
        meeting.Status = "Cancelled";
        meeting.UpdatedAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(ct);
        await Log(actor, $"Cancelled meeting {meeting.Title}", ct);
    }

    public async Task<object> MeetingRoomAsync(Guid id, CancellationToken ct)
    {
        var meeting = await RequireMeeting(id, ct);
        var participants = await _db.MeetingParticipants.AsNoTracking().Where(item => item.MeetingId == id).ToListAsync(ct);
        var participantIds = participants.Select(item => item.Id).ToList();
        var presence = await _db.MeetingPresences.AsNoTracking().Where(item => participantIds.Contains(item.ParticipantId)).ToListAsync(ct);
        var requests = await _db.MeetingJoinRequests.AsNoTracking().Where(item => item.MeetingId == id && item.Status == "pending").ToListAsync(ct);
        var teacherIds = requests.Select(item => item.TeacherId).ToList();
        var teachers = await _db.Teachers.AsNoTracking().Where(teacher => teacherIds.Contains(teacher.Id)).ToListAsync(ct);
        var invited = await _db.MeetingInvitations.AsNoTracking().Where(item => item.MeetingId == id && item.TeacherId != null).Select(item => item.TeacherId!.Value).ToListAsync(ct);
        return new
        {
            meeting = MeetingView(meeting, participants.Count),
            participants = participants.Select(person => new
            {
                role = person.Role,
                id = person.AccountId,
                name = person.DisplayName,
                sessions = presence.Where(item => item.ParticipantId == person.Id).Select(item => new { joinedAt = item.JoinedAt.ToUnixTimeMilliseconds(), leftAt = item.LeftAt?.ToUnixTimeMilliseconds() })
            }),
            requests = requests.Select(item => new { teacherId = item.TeacherId, name = teachers.FirstOrDefault(teacher => teacher.Id == item.TeacherId)?.Name ?? "Teacher", status = item.Status, requestedAt = item.RequestedAt.ToUnixTimeMilliseconds() }),
            invitedTeacherIds = invited
        };
    }

    public async Task<object> MeetingHistoryAsync(Guid id, CancellationToken ct)
    {
        var room = await MeetingRoomAsync(id, ct);
        return room;
    }

    public async Task InviteTeacherAsync(Guid actor, Guid meetingId, Guid teacherId, CancellationToken ct)
    {
        var meeting = await RequireMeeting(meetingId, ct);
        if (meeting.Status != "Live") throw new AppException(409, "Only live meetings can invite a teacher.");
        var teacher = await _db.Teachers.FirstOrDefaultAsync(item => item.Id == teacherId && item.Active, ct) ?? throw new AppException(404, "Active teacher not found.");
        if (await _db.MeetingInvitations.AnyAsync(item => item.MeetingId == meetingId && item.TeacherId == teacherId, ct))
            throw new AppException(409, "This teacher has already been invited.");
        _db.MeetingInvitations.Add(new MeetingInvitation { Id = Guid.NewGuid(), MeetingId = meetingId, TeacherId = teacherId, CreatedAt = DateTimeOffset.UtcNow });
        _db.Messages.Add(new Message { Id = Guid.NewGuid(), ThreadType = "admin", TeacherId = teacherId, Sender = "admin", Body = $"Admin wants you to join the live meeting \"{meeting.Title}\".", MeetingId = meetingId, CreatedAt = DateTimeOffset.UtcNow });
        await _db.SaveChangesAsync(ct);
        await Log(actor, $"Invited {teacher.Name} to a meeting", ct);
    }

    public async Task AdmitTeacherAsync(Guid meetingId, Guid teacherId, CancellationToken ct)
    {
        var meeting = await RequireMeeting(meetingId, ct);
        if (meeting.Status != "Live") throw new AppException(409, "This meeting is no longer live.");
        var request = await _db.MeetingJoinRequests.FirstOrDefaultAsync(item => item.MeetingId == meetingId && item.TeacherId == teacherId && item.Status == "pending", ct)
            ?? throw new AppException(404, "Pending teacher request not found.");
        request.Status = "admitted";
        request.AdmittedAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(ct);
    }

    public async Task<object> SettingsAsync(CancellationToken ct)
    {
        var row = await SettingsRow(ct);
        return SettingsView(row);
    }

    public async Task<object> UpdateSettingAsync(Guid actor, string key, object? value, CancellationToken ct)
    {
        var row = await SettingsRow(ct);
        var booleans = new Dictionary<string, Action<bool>>
        {
            ["demoReg"] = flag => row.DemoRegistrationOpen = flag,
            ["welcome"] = flag => row.WelcomeEmail = flag,
            ["seatCap"] = flag => row.EnforceSeatCapacity = flag,
            ["emailNew"] = flag => row.EmailOnRegistration = flag,
            ["emailPay"] = flag => row.EmailOnPayment = flag,
            ["remFee"] = flag => row.RemindFees = flag,
            ["remSes"] = flag => row.RemindSessions = flag,
            ["remHw"] = flag => row.RemindHomework = flag,
            ["cert"] = flag => row.CertificatesEnabled = flag,
            ["stripe"] = flag => row.StripeEnabled = flag,
            ["zoom"] = flag => row.ZoomEnabled = flag,
            ["smtp"] = flag => row.SmtpEnabled = flag
        };
        if (booleans.TryGetValue(key, out var set))
        {
            if (value is not bool flag && !(value is System.Text.Json.JsonElement element && element.ValueKind is System.Text.Json.JsonValueKind.True or System.Text.Json.JsonValueKind.False))
                throw new AppException(422, "Choose an enabled or disabled state.", new Dictionary<string, string> { ["value"] = "Choose an enabled or disabled state." });
            var enabled = value is bool direct ? direct : ((System.Text.Json.JsonElement)value!).GetBoolean();
            set(enabled);
        }
        else if (key == "cap")
        {
            var number = value is System.Text.Json.JsonElement json ? json.GetInt32() : Convert.ToInt32(value);
            if (number is < 1 or > 100000) throw new AppException(422, "Enter a default capacity from 1 to 100,000.", new Dictionary<string, string> { ["value"] = "Enter a default capacity from 1 to 100,000." });
            row.DefaultCapacity = number;
        }
        else throw new AppException(422, "This setting cannot be changed here.", new Dictionary<string, string> { ["key"] = "This setting cannot be changed here." });
        row.UpdatedAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(ct);
        await Log(actor, "Updated a system setting", ct);
        return SettingsView(row);
    }

    public async Task<object> ResetSettingsAsync(Guid actor, CancellationToken ct)
    {
        var row = await SettingsRow(ct);
        row.DemoRegistrationOpen = true;
        row.WelcomeEmail = true;
        row.EnforceSeatCapacity = true;
        row.DefaultCapacity = 30;
        row.EmailOnRegistration = true;
        row.EmailOnPayment = false;
        row.RemindFees = false;
        row.RemindSessions = false;
        row.RemindHomework = false;
        row.CertificatesEnabled = false;
        row.StripeEnabled = false;
        row.ZoomEnabled = false;
        row.SmtpEnabled = false;
        row.WebhookUrl = null;
        row.UpdatedAt = DateTimeOffset.UtcNow;
        var extras = await _db.RegistrationFormFields.Where(field => field.Removable).ToListAsync(ct);
        _db.RegistrationFormFields.RemoveRange(extras);
        await _db.SaveChangesAsync(ct);
        await Log(actor, "Reset system settings", ct);
        return await AdvancedSettingsAsync(ct);
    }

    public async Task<object> AdvancedSettingsAsync(CancellationToken ct)
    {
        var fields = await _db.RegistrationFormFields.AsNoTracking().OrderBy(field => field.Position).ToListAsync(ct);
        var settings = await SettingsRow(ct);
        return new
        {
            form = fields.Select(field => new { index = field.Position, name = field.Name, mode = field.Mode, removable = field.Removable }),
            modes = new[] { "Required", "Optional", "Hidden" },
            api = new { keyHint = "Managed on the server", hook = settings.WebhookUrl ?? "" }
        };
    }

    public async Task SetFormFieldAsync(int index, string? mode, CancellationToken ct)
    {
        var field = await _db.RegistrationFormFields.FirstOrDefaultAsync(item => item.Position == index, ct) ?? throw new AppException(404, "Form field not found.");
        if (mode is not ("Required" or "Optional" or "Hidden")) throw new AppException(422, "Choose Required, Optional or Hidden.", new Dictionary<string, string> { ["mode"] = "Choose Required, Optional or Hidden." });
        field.Mode = mode;
        await _db.SaveChangesAsync(ct);
    }

    public async Task AddFormFieldAsync(string? name, CancellationToken ct)
    {
        var label = (name ?? "").Trim();
        if (label.Length is < 1 or > 60) throw new AppException(422, "Enter a field name of 1 to 60 characters.", new Dictionary<string, string> { ["name"] = "Enter a field name of 1 to 60 characters." });
        if (await _db.RegistrationFormFields.AnyAsync(field => field.Name.ToLower() == label.ToLower(), ct))
            throw new AppException(422, "This field already exists.", new Dictionary<string, string> { ["name"] = "This field already exists." });
        var next = await _db.RegistrationFormFields.MaxAsync(field => (int?)field.Position, ct) ?? -1;
        _db.RegistrationFormFields.Add(new RegistrationFormField { Id = Guid.NewGuid(), Position = next + 1, Name = label, Mode = "Optional", Removable = true });
        await _db.SaveChangesAsync(ct);
    }

    public async Task RemoveFormFieldAsync(int index, CancellationToken ct)
    {
        var field = await _db.RegistrationFormFields.FirstOrDefaultAsync(item => item.Position == index, ct) ?? throw new AppException(404, "Form field not found.");
        if (!field.Removable) throw new AppException(409, "The first four registration fields cannot be removed.");
        _db.RegistrationFormFields.Remove(field);
        await _db.SaveChangesAsync(ct);
    }

    public async Task SetWebhookAsync(Guid actor, string? url, CancellationToken ct)
    {
        var value = (url ?? "").Trim();
        if (value.Length > 0 && !IsHttp(value)) throw new AppException(422, "Must start with http:// or https://", new Dictionary<string, string> { ["hook"] = "Must start with http:// or https://" });
        var row = await SettingsRow(ct);
        row.WebhookUrl = value.Length == 0 ? null : value;
        row.UpdatedAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(ct);
        await Log(actor, "Updated the webhook URL", ct);
    }

    public async Task<object> ActivityAsync(CancellationToken ct) =>
        (await _db.ActivityLog.AsNoTracking().OrderByDescending(item => item.OccurredAt).Take(200).ToListAsync(ct))
        .Select(item => new { at = item.OccurredAt.ToUnixTimeMilliseconds(), action = item.Action })
        .ToList();

    private async Task<List<object>> ModuleListAsync(Guid courseId, CancellationToken ct)
    {
        var sections = await _db.Sections.AsNoTracking().Where(section => section.CourseId == courseId).ToListAsync(ct);
        var teachers = await _db.Teachers.AsNoTracking().ToListAsync(ct);
        var enrollments = await _db.Enrollments.AsNoTracking().ToListAsync(ct);
        var students = await _db.Students.AsNoTracking().Include(student => student.Account).ToListAsync(ct);
        return sections.Select(section =>
        {
            var roster = enrollments.Where(item => item.SectionId == section.Id).Select(item =>
            {
                var student = students.FirstOrDefault(value => value.Id == item.StudentId);
                return student is null ? null : new { id = student.Id, code = student.StudentCode, name = student.Name, email = student.Account?.Email ?? "", status = student.Status, enrolled = Iso(item.EnrolledOn) };
            }).Where(item => item is not null).ToList();
            return (object)new
            {
                id = section.Id,
                name = section.Name,
                desc = section.Description ?? "",
                cap = section.Capacity ?? 0,
                teacher = section.TeacherId,
                teacherName = teachers.FirstOrDefault(teacher => teacher.Id == section.TeacherId)?.Name ?? "",
                students = roster.Count,
                roster
            };
        }).ToList();
    }

    private static object BatchSummary(Batch batch, List<Course> courses, List<Section> sections, List<Enrollment> enrollments)
    {
        var courseIds = courses.Where(course => course.BatchId == batch.Id).Select(course => course.Id).ToHashSet();
        var sectionIds = sections.Where(section => courseIds.Contains(section.CourseId)).Select(section => section.Id).ToHashSet();
        return new
        {
            id = batch.Id,
            num = batch.BatchNumber,
            name = batch.Name ?? "",
            desc = batch.Description ?? "",
            start = Iso(batch.StartsOn),
            status = batch.Status,
            courses = courseIds.Count,
            modules = sectionIds.Count,
            students = enrollments.Where(item => sectionIds.Contains(item.SectionId)).Select(item => item.StudentId).Distinct().Count()
        };
    }

    private static dynamic StudentView(Student student, List<Enrollment> enrollments, List<Section> sections, List<Course> courses, List<Batch> batches)
    {
        var modules = enrollments.Where(item => item.StudentId == student.Id).Select(item =>
        {
            var section = sections.FirstOrDefault(value => value.Id == item.SectionId);
            var course = courses.FirstOrDefault(value => value.Id == section?.CourseId);
            var batch = batches.FirstOrDefault(value => value.Id == course?.BatchId);
            return section is null || course is null ? null : new
            {
                id = section.Id,
                name = section.Name,
                course = course.Name,
                batchId = batch?.Id.ToString() ?? "",
                batchNum = batch?.BatchNumber,
                path = $"{(batch is null ? "Batch" : $"Batch {batch.BatchNumber}")} › {course.Name} › {section.Name}"
            };
        }).Where(item => item is not null).ToList();
        return new
        {
            id = student.Id,
            code = student.StudentCode,
            name = student.Name,
            email = student.Account?.Email ?? "",
            status = student.Status,
            attendance = student.AttendancePercent ?? 0,
            track = student.Track ?? "",
            added = Iso(student.JoinedOn),
            modules
        };
    }

    private static object InvoiceView(Invoice invoice) => new
    {
        id = invoice.Id,
        number = invoice.InvoiceNumber,
        who = invoice.CounterpartyName,
        what = invoice.Description,
        amt = invoice.Amount,
        st = invoice.Status,
        d = Iso(invoice.IssuedOn),
        m = invoice.Method ?? "",
        @out = invoice.Direction == "payable" ? 1 : 0
    };

    private static object MeetingView(Meeting meeting, int participants) => new
    {
        id = meeting.Id,
        title = meeting.Title,
        date = Iso(meeting.MeetingDate),
        time = meeting.StartsAt.ToString("HH:mm"),
        mins = meeting.DurationMinutes,
        section = meeting.SectionId?.ToString() ?? "",
        organizerName = "Admin",
        organizerRole = meeting.OrganizerRole,
        status = meeting.Status,
        audienceLabel = meeting.AudienceLabel ?? "",
        participantCount = participants
    };

    private static object MessageView(Message message) => new
    {
        id = message.Id,
        body = message.Body,
        from = message.Sender,
        at = message.CreatedAt.ToUnixTimeMilliseconds()
    };

    private static object SettingsView(InstitutionSetting row) => new
    {
        demoReg = row.DemoRegistrationOpen,
        welcome = row.WelcomeEmail,
        seatCap = row.EnforceSeatCapacity,
        cap = row.DefaultCapacity,
        emailNew = row.EmailOnRegistration,
        emailPay = row.EmailOnPayment,
        remFee = row.RemindFees,
        remSes = row.RemindSessions,
        remHw = row.RemindHomework,
        cert = row.CertificatesEnabled,
        stripe = row.StripeEnabled,
        zoom = row.ZoomEnabled,
        smtp = row.SmtpEnabled
    };

    private async Task<InstitutionSetting> SettingsRow(CancellationToken ct)
    {
        var row = await _db.InstitutionSettings.FirstOrDefaultAsync(item => item.Id == 1, ct);
        if (row is not null) return row;
        row = new InstitutionSetting { Id = 1, UpdatedAt = DateTimeOffset.UtcNow };
        _db.InstitutionSettings.Add(row);
        await _db.SaveChangesAsync(ct);
        return row;
    }

    private async Task<Meeting> RequireMeeting(Guid id, CancellationToken ct) =>
        await _db.Meetings.FirstOrDefaultAsync(item => item.Id == id, ct) ?? throw new AppException(404, "Meeting not found.");

    private async Task<(int Num, string? Name, string? Desc, DateOnly? Start, string Status)> ValidateBatchAsync(BatchInput input, Guid? id, CancellationToken ct)
    {
        var errors = new Dictionary<string, string>();
        if (input.Num < 1) errors["num"] = "Enter a batch number (1 or more).";
        else if (await _db.Batches.AnyAsync(batch => batch.BatchNumber == input.Num && batch.Id != id, ct)) errors["num"] = $"Batch {input.Num} already exists.";
        DateOnly? start = null;
        if (!string.IsNullOrWhiteSpace(input.Start))
        {
            if (!DateOnly.TryParse(input.Start, out var parsed)) errors["start"] = "Enter a valid start date.";
            else start = parsed;
        }
        if (input.Status is not ("Upcoming" or "Active" or "Completed")) errors["status"] = "Choose a valid status.";
        if ((input.Name ?? "").Trim().Length > 120) errors["name"] = "Batch name must be 120 characters or fewer.";
        if ((input.Desc ?? "").Trim().Length > 500) errors["desc"] = "Description must be 500 characters or fewer.";
        if (errors.Count > 0) throw new AppException(422, "Check the batch details and try again.", errors);
        return (input.Num, EmptyToNull(input.Name), EmptyToNull(input.Desc), start, input.Status!);
    }

    private async Task<(string Name, string Cat, string? Desc)> ValidateCourseAsync(Guid batchId, CourseInput input, Guid? id, CancellationToken ct)
    {
        var errors = new Dictionary<string, string>();
        var name = Require(input.Name, 120, "name", "Enter a course name of 1 to 120 characters.", errors);
        if (input.Cat is not ("Technical" or "Non-Technical")) errors["cat"] = "Choose a valid category.";
        if ((input.Desc ?? "").Trim().Length > 500) errors["desc"] = "Description must be 500 characters or fewer.";
        if (errors.Count == 0 && await _db.Courses.AnyAsync(course => course.BatchId == batchId && course.Id != id && course.Name.ToLower() == name.ToLower(), ct))
            errors["name"] = "This batch already has a course with that name.";
        if (errors.Count > 0) throw new AppException(422, "Check the course details and try again.", errors);
        return (name, input.Cat!, EmptyToNull(input.Desc));
    }

    private async Task<(string Name, string? Desc, int? Cap)> ValidateModuleAsync(Guid courseId, ModuleInput input, Guid? id, CancellationToken ct)
    {
        var errors = new Dictionary<string, string>();
        var name = Require(input.Name, 120, "name", "Enter a module name of 1 to 120 characters.", errors);
        if ((input.Desc ?? "").Trim().Length > 500) errors["desc"] = "Description must be 500 characters or fewer.";
        int? cap = null;
        if (!string.IsNullOrWhiteSpace(input.Cap))
        {
            if (!int.TryParse(input.Cap, out var parsed) || parsed < 1) errors["cap"] = "Enter a positive capacity, or leave blank for no limit.";
            else cap = parsed;
        }
        if (errors.Count == 0 && await _db.Sections.AnyAsync(section => section.CourseId == courseId && section.Id != id && section.Name.ToLower() == name.ToLower(), ct))
            errors["name"] = "This course already has a module with that name.";
        if (errors.Count > 0) throw new AppException(422, "Check the module details and try again.", errors);
        return (name, EmptyToNull(input.Desc), cap);
    }

    private async Task Log(Guid actor, string action, CancellationToken ct)
    {
        _db.ActivityLog.Add(new ActivityEntry { Id = Guid.NewGuid(), OccurredAt = DateTimeOffset.UtcNow, ActorAccountId = actor, Action = action });
        try { await _db.SaveChangesAsync(ct); }
        catch { _db.ChangeTracker.Clear(); }
    }

    private static string Require(string? value, int max, string field, string message, Dictionary<string, string> errors)
    {
        var text = (value ?? "").Trim();
        if (text.Length < 1 || text.Length > max) errors[field] = message;
        return text;
    }

    private static string RequireBody(string? body)
    {
        var text = (body ?? "").Trim();
        if (text.Length is < 1 or > 2000) throw new AppException(422, "Write a message of 1 to 2000 characters.", new Dictionary<string, string> { ["body"] = "Write a message of 1 to 2000 characters." });
        return text;
    }

    private static string? EmptyToNull(string? value)
    {
        var text = (value ?? "").Trim();
        return text.Length == 0 ? null : text;
    }

    private static string Iso(DateOnly? value) => value?.ToString("yyyy-MM-dd") ?? "";
    private static bool IsEmail(string email) => email.Length is > 3 and <= 254 && email.Contains('@') && email.Contains('.') && !email.Contains(' ');
    private static bool IsHttp(string value) => Uri.TryCreate(value, UriKind.Absolute, out var uri) && uri.Scheme is "http" or "https";
}

public sealed record BatchInput(int Num, string? Name, string? Desc, string? Start, string? Status);
public sealed record CourseInput(string? Name, string? Cat, string? Desc);
public sealed record ModuleInput(string? Name, string? Desc, string? Cap);
public sealed record StudentUpdate(string? Name, string? Email, string? Track, string? Status, decimal? Attendance);
public sealed record TeacherUpdate(string? Name, string? Email, string? Role, string? Spec, string? Type);
public sealed record SessionInput(string? Topic, string? Section, string? Date, string? Time, int Mins, string? Link);
public sealed record ConvertDemoInput(string? SectionId, string? Password, string? ConfirmPassword);
public sealed record DemoSessionInput(string? Title, string? Date, string? Time, int Cap, string? Lead, string? Room, string? Link);
public sealed record InvoiceInput(string? Who, string? What, decimal Amt);
public sealed record AnnouncementInput(string? Subj, string? Msg, string? Aud);
public sealed record MeetingInput(string? Title, string? Date, string? Time, int Mins, List<string>? Courses, List<string>? Teachers);
