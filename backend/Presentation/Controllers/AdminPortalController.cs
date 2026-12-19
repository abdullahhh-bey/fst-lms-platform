using Application.Auth;
using Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Presentation.Security;

namespace Presentation.Controllers;

[ApiController]
[Route("api/admin")]
[EnableRateLimiting("admin")]
public sealed class AdminPortalController : ControllerBase
{
    private readonly AuthService _auth;
    private readonly AdminService _admin;

    public AdminPortalController(AuthService auth, AdminService admin)
    {
        _auth = auth;
        _admin = admin;
    }

    [HttpGet("dashboard")] public async Task<IActionResult> Dashboard(CancellationToken ct) { await Admin(ct); return Ok(await _admin.DashboardAsync(ct)); }
    [HttpGet("batches")] public async Task<IActionResult> Batches(CancellationToken ct) { await Admin(ct); return Ok(await _admin.BatchesAsync(ct)); }
    [HttpGet("batches/{id:guid}")] public async Task<IActionResult> Batch(Guid id, CancellationToken ct) { await Admin(ct); return Ok(await _admin.BatchAsync(id, ct)); }
    [HttpPost("batches")] public async Task<IActionResult> CreateBatch([FromBody] BatchBody? body, CancellationToken ct) => Ok(await _admin.CreateBatchAsync((await Admin(ct)).Id, new BatchInput(body?.Num ?? 0, body?.Name, body?.Desc, body?.Start, body?.Status), ct));
    [HttpPut("batches/{id:guid}")] public async Task<IActionResult> UpdateBatch(Guid id, [FromBody] BatchBody? body, CancellationToken ct) => Ok(await _admin.UpdateBatchAsync((await Admin(ct)).Id, id, new BatchInput(body?.Num ?? 0, body?.Name, body?.Desc, body?.Start, body?.Status), ct));
    [HttpDelete("batches/{id:guid}")] public async Task<IActionResult> DeleteBatch(Guid id, CancellationToken ct) { var admin = await Admin(ct); await _admin.DeleteBatchAsync(admin.Id, id, ct); return Ok(new { ok = true }); }

    [HttpGet("courses/{id:guid}")] public async Task<IActionResult> Course(Guid id, CancellationToken ct) { await Admin(ct); return Ok(await _admin.CourseAsync(id, ct)); }
    [HttpPost("batches/{batchId:guid}/courses")] public async Task<IActionResult> CreateCourse(Guid batchId, [FromBody] CourseBody? body, CancellationToken ct) => Ok(await _admin.CreateCourseAsync((await Admin(ct)).Id, batchId, new CourseInput(body?.Name, body?.Cat, body?.Desc), ct));
    [HttpPut("courses/{id:guid}")] public async Task<IActionResult> UpdateCourse(Guid id, [FromBody] CourseBody? body, CancellationToken ct) => Ok(await _admin.UpdateCourseAsync((await Admin(ct)).Id, id, new CourseInput(body?.Name, body?.Cat, body?.Desc), ct));
    [HttpDelete("courses/{id:guid}")] public async Task<IActionResult> DeleteCourse(Guid id, CancellationToken ct) { var admin = await Admin(ct); await _admin.DeleteCourseAsync(admin.Id, id, ct); return Ok(new { ok = true }); }

    [HttpGet("modules")] public async Task<IActionResult> Modules(CancellationToken ct) { await Admin(ct); return Ok(await _admin.AllModulesAsync(ct)); }
    [HttpGet("modules/{id:guid}")] public async Task<IActionResult> Module(Guid id, CancellationToken ct) { await Admin(ct); return Ok(await _admin.ModuleAsync(id, ct)); }
    [HttpPost("courses/{courseId:guid}/modules")] public async Task<IActionResult> CreateModule(Guid courseId, [FromBody] ModuleBody? body, CancellationToken ct) => Ok(await _admin.CreateModuleAsync((await Admin(ct)).Id, courseId, new ModuleInput(body?.Name, body?.Desc, body?.Cap), ct));
    [HttpPut("modules/{id:guid}")] public async Task<IActionResult> UpdateModule(Guid id, [FromBody] ModuleBody? body, CancellationToken ct) => Ok(await _admin.UpdateModuleAsync((await Admin(ct)).Id, id, new ModuleInput(body?.Name, body?.Desc, body?.Cap), ct));
    [HttpPut("modules/{id:guid}/teacher")] public async Task<IActionResult> AssignTeacher(Guid id, [FromBody] AssignBody? body, CancellationToken ct) { var admin = await Admin(ct); await _admin.AssignTeacherAsync(admin.Id, id, Guid.TryParse(body?.TeacherId, out var teacherId) ? teacherId : null, ct); return Ok(new { ok = true }); }
    [HttpPost("modules/{id:guid}/enrollments")] public async Task<IActionResult> Enroll(Guid id, [FromBody] EnrollBody? body, CancellationToken ct) { var admin = await Admin(ct); await _admin.EnrollAsync(admin.Id, id, (body?.StudentIds ?? []).Where(value => Guid.TryParse(value, out _)).Select(Guid.Parse).ToList(), ct); return Ok(new { ok = true, message = "Students enrolled." }); }
    [HttpDelete("modules/{id:guid}/enrollments/{studentId:guid}")] public async Task<IActionResult> Unenroll(Guid id, Guid studentId, CancellationToken ct) { var admin = await Admin(ct); await _admin.UnenrollAsync(admin.Id, id, studentId, ct); return Ok(new { ok = true }); }
    [HttpDelete("modules/{id:guid}")] public async Task<IActionResult> DeleteModule(Guid id, CancellationToken ct) { var admin = await Admin(ct); await _admin.DeleteModuleAsync(admin.Id, id, ct); return Ok(new { ok = true }); }

    [HttpGet("students")] public async Task<IActionResult> Students(CancellationToken ct) { await Admin(ct); return Ok(await _admin.StudentsAsync(ct)); }
    [HttpGet("students/{id:guid}")] public async Task<IActionResult> Student(Guid id, CancellationToken ct) { await Admin(ct); return Ok(await _admin.StudentAsync(id, ct)); }
    [HttpPut("students/{id:guid}")] public async Task<IActionResult> UpdateStudent(Guid id, [FromBody] StudentBody? body, CancellationToken ct) => Ok(await _admin.UpdateStudentAsync((await Admin(ct)).Id, id, new StudentUpdate(body?.Name, body?.Email, body?.Track, body?.Status, body?.Attendance), ct));
    [HttpPost("students/{id:guid}/approve")] public async Task<IActionResult> Approve(Guid id, CancellationToken ct) { var admin = await Admin(ct); await _admin.ApproveStudentAsync(admin.Id, id, ct); return Ok(new { ok = true, message = "Student approved." }); }
    [HttpDelete("students/{id:guid}")] public async Task<IActionResult> DeleteStudent(Guid id, CancellationToken ct) { var admin = await Admin(ct); await _admin.DeleteStudentAsync(admin.Id, id, ct); return Ok(new { ok = true, message = "Student deleted." }); }

    [HttpGet("teachers")] public async Task<IActionResult> Teachers(CancellationToken ct) { await Admin(ct); return Ok(await _admin.TeachersAsync(ct)); }
    [HttpPut("teachers/{id:guid}")] public async Task<IActionResult> UpdateTeacher(Guid id, [FromBody] TeacherBody? body, CancellationToken ct) => Ok(await _admin.UpdateTeacherAsync((await Admin(ct)).Id, id, new TeacherUpdate(body?.Name, body?.Email, body?.Role, body?.Spec, body?.Type), ct));
    [HttpPost("teachers/{id:guid}/active")] public async Task<IActionResult> SetTeacherActive(Guid id, [FromBody] ActiveBody? body, CancellationToken ct) { var admin = await Admin(ct); await _admin.SetTeacherActiveAsync(admin.Id, id, body?.Active == true, ct); return Ok(new { ok = true, message = body?.Active == true ? "Teacher activated." : "Teacher deactivated." }); }

    [HttpGet("sessions")] public async Task<IActionResult> Sessions(CancellationToken ct) { await Admin(ct); return Ok(await _admin.SessionsAsync(ct)); }
    [HttpPost("sessions")] public async Task<IActionResult> Schedule([FromBody] SessionBody? body, CancellationToken ct) => Ok(await _admin.ScheduleSessionAsync((await Admin(ct)).Id, new SessionInput(body?.Topic, body?.Section, body?.Date, body?.Time, body?.Mins ?? 0, body?.Link), ct));
    [HttpDelete("sessions/{id:guid}")] public async Task<IActionResult> DeleteSession(Guid id, CancellationToken ct) { var admin = await Admin(ct); await _admin.DeleteSessionAsync(admin.Id, id, ct); return Ok(new { ok = true }); }

    [HttpGet("demos")] public async Task<IActionResult> Demos(CancellationToken ct) { await Admin(ct); return Ok(await _admin.DemosAsync(ct)); }
    [HttpPost("demos/{id:guid}/status")] public async Task<IActionResult> DemoStatus(Guid id, [FromBody] StatusBody? body, CancellationToken ct) { var admin = await Admin(ct); await _admin.SetDemoStatusAsync(admin.Id, id, body?.Status, ct); return Ok(new { ok = true, message = "Registration updated." }); }
    [HttpPost("demos/{id:guid}/convert")] public async Task<IActionResult> Convert(Guid id, [FromBody] ConvertBody? body, CancellationToken ct) { var created = await _admin.ConvertDemoAsync(Request.Cookies[SessionCookie.Name], id, new ConvertDemoInput(body?.SectionId, body?.Password, body?.ConfirmPassword), ct); return Ok(new { created, message = "Student created. The welcome email was sent." }); }
    [HttpGet("demo-sessions")] public async Task<IActionResult> DemoSessions(CancellationToken ct) { await Admin(ct); return Ok(await _admin.DemoSessionsAsync(ct)); }
    [HttpPost("demo-sessions")] public async Task<IActionResult> CreateDemoSession([FromBody] DemoSessionBody? body, CancellationToken ct) { var admin = await Admin(ct); await _admin.CreateDemoSessionAsync(admin.Id, new DemoSessionInput(body?.Title, body?.Date, body?.Time, body?.Cap ?? 0, body?.Lead, body?.Room, body?.Link), ct); return Ok(new { ok = true, message = "Demo session scheduled." }); }
    [HttpDelete("demo-sessions/{id:guid}")] public async Task<IActionResult> CancelDemoSession(Guid id, CancellationToken ct) { var admin = await Admin(ct); await _admin.CancelDemoSessionAsync(admin.Id, id, ct); return Ok(new { ok = true }); }

    [HttpGet("invoices")] public async Task<IActionResult> Invoices(CancellationToken ct) { await Admin(ct); return Ok(await _admin.InvoicesAsync(ct)); }
    [HttpPost("invoices")] public async Task<IActionResult> CreateInvoice([FromBody] InvoiceBody? body, CancellationToken ct) => Ok(await _admin.CreateInvoiceAsync((await Admin(ct)).Id, new InvoiceInput(body?.Who, body?.What, body?.Amt ?? 0), ct));
    [HttpPost("invoices/{id:guid}/status")] public async Task<IActionResult> InvoiceStatus(Guid id, [FromBody] StatusBody? body, CancellationToken ct) { var admin = await Admin(ct); await _admin.SetInvoiceStatusAsync(admin.Id, id, body?.Status, ct); return Ok(new { ok = true, message = "Invoice updated." }); }

    [HttpGet("announcements")] public async Task<IActionResult> Announcements(CancellationToken ct) { await Admin(ct); return Ok(await _admin.AnnouncementsAsync(ct)); }
    [HttpPost("announcements")] public async Task<IActionResult> CreateAnnouncement([FromBody] AnnouncementBody? body, CancellationToken ct) { var admin = await Admin(ct); await _admin.CreateAnnouncementAsync(admin.Id, new AnnouncementInput(body?.Subj, body?.Msg, body?.Aud), ct); return Ok(new { ok = true, message = "Announcement sent." }); }

    [HttpGet("messages/teachers")] public async Task<IActionResult> TeacherThreads(CancellationToken ct) { await Admin(ct); return Ok(await _admin.TeacherThreadsAsync(ct)); }
    [HttpGet("messages/teachers/{id:guid}")] public async Task<IActionResult> TeacherThread(Guid id, CancellationToken ct) { await Admin(ct); return Ok(await _admin.TeacherThreadAsync(id, ct)); }
    [HttpPost("messages/teachers")] public async Task<IActionResult> SendTeacher([FromBody] MessageBody? body, CancellationToken ct) { var admin = await Admin(ct); await _admin.SendTeacherMessageAsync(admin.Id, Parse(body?.Teacher, "Teacher not found."), body?.Body, ct); return Ok(new { ok = true, message = "Message sent." }); }
    [HttpGet("messages/teachers/unread")] public async Task<IActionResult> UnreadTeachers(CancellationToken ct) { await Admin(ct); return Ok(new { count = await _admin.UnreadTeacherMessagesAsync(ct) }); }
    [HttpGet("messages/students")] public async Task<IActionResult> StudentThreads(CancellationToken ct) { await Admin(ct); return Ok(await _admin.StudentThreadsAsync(ct)); }
    [HttpGet("messages/students/{id:guid}")] public async Task<IActionResult> StudentThread(Guid id, CancellationToken ct) { await Admin(ct); return Ok(await _admin.StudentThreadAsync(id, ct)); }
    [HttpPost("messages/students")] public async Task<IActionResult> SendStudent([FromBody] MessageBody? body, CancellationToken ct) { var admin = await Admin(ct); await _admin.SendStudentMessageAsync(admin.Id, Parse(body?.Student, "Student not found."), body?.Body, ct); return Ok(new { ok = true, message = "Message sent." }); }
    [HttpGet("messages/students/unread")] public async Task<IActionResult> UnreadStudents(CancellationToken ct) { await Admin(ct); return Ok(new { count = await _admin.UnreadStudentMessagesAsync(ct) }); }

    [HttpGet("meetings")] public async Task<IActionResult> Meetings(CancellationToken ct) { await Admin(ct); return Ok(await _admin.MeetingsAsync(ct)); }
    [HttpGet("meetings/options")] public async Task<IActionResult> MeetingOptions(CancellationToken ct) { await Admin(ct); return Ok(await _admin.MeetingOptionsAsync(ct)); }
    [HttpPost("meetings")] public async Task<IActionResult> CreateMeeting([FromBody] MeetingBody? body, CancellationToken ct) => Ok(await _admin.CreateMeetingAsync((await Admin(ct)).Id, new MeetingInput(body?.Title, body?.Date, body?.Time, body?.Mins ?? 0, body?.Courses, body?.Teachers), ct));
    [HttpPost("meetings/{id:guid}/start")] public async Task<IActionResult> Start(Guid id, CancellationToken ct) => Ok(await _admin.StartMeetingAsync((await Admin(ct)).Id, id, ct));
    [HttpPost("meetings/{id:guid}/join")] public async Task<IActionResult> Join(Guid id, CancellationToken ct) => Ok(await _admin.JoinMeetingAsync((await Admin(ct)).Id, id, ct));
    [HttpPost("meetings/{id:guid}/leave")] public async Task<IActionResult> Leave(Guid id, CancellationToken ct) { var admin = await Admin(ct); await _admin.LeaveMeetingAsync(admin.Id, id, ct); return Ok(new { ok = true }); }
    [HttpPost("meetings/{id:guid}/end")] public async Task<IActionResult> End(Guid id, CancellationToken ct) { var admin = await Admin(ct); await _admin.EndMeetingAsync(admin.Id, id, ct); return Ok(new { ok = true, message = "Meeting ended." }); }
    [HttpPost("meetings/{id:guid}/cancel")] public async Task<IActionResult> Cancel(Guid id, CancellationToken ct) { var admin = await Admin(ct); await _admin.CancelMeetingAsync(admin.Id, id, ct); return Ok(new { ok = true, message = "Meeting cancelled." }); }
    [HttpGet("meetings/{id:guid}")] public async Task<IActionResult> Room(Guid id, CancellationToken ct) { await Admin(ct); return Ok(await _admin.MeetingRoomAsync(id, ct)); }
    [HttpGet("meetings/{id:guid}/history")] public async Task<IActionResult> History(Guid id, CancellationToken ct) { await Admin(ct); return Ok(await _admin.MeetingHistoryAsync(id, ct)); }
    [HttpPost("meetings/{id:guid}/invite")] public async Task<IActionResult> Invite(Guid id, [FromBody] InviteBody? body, CancellationToken ct) { var admin = await Admin(ct); await _admin.InviteTeacherAsync(admin.Id, id, Parse(body?.Teacher, "Active teacher not found."), ct); return Ok(new { ok = true, message = "Invitation sent." }); }
    [HttpPost("meetings/{id:guid}/admit")] public async Task<IActionResult> Admit(Guid id, [FromBody] InviteBody? body, CancellationToken ct) { await Admin(ct); await _admin.AdmitTeacherAsync(id, Parse(body?.Teacher, "Pending teacher request not found."), ct); return Ok(new { ok = true, message = "Teacher admitted." }); }

    [HttpGet("settings")] public async Task<IActionResult> Settings(CancellationToken ct) { await Admin(ct); return Ok(await _admin.SettingsAsync(ct)); }
    [HttpPut("settings/{key}")] public async Task<IActionResult> UpdateSetting(string key, [FromBody] SettingBody? body, CancellationToken ct) => Ok(await _admin.UpdateSettingAsync((await Admin(ct)).Id, key, body?.Value, ct));
    [HttpPost("settings/reset")] public async Task<IActionResult> Reset(CancellationToken ct) => Ok(await _admin.ResetSettingsAsync((await Admin(ct)).Id, ct));
    [HttpGet("settings/advanced")] public async Task<IActionResult> Advanced(CancellationToken ct) { await Admin(ct); return Ok(await _admin.AdvancedSettingsAsync(ct)); }
    [HttpPut("settings/form/{index:int}")] public async Task<IActionResult> SetField(int index, [FromBody] ModeBody? body, CancellationToken ct) { await Admin(ct); await _admin.SetFormFieldAsync(index, body?.Mode, ct); return Ok(await _admin.AdvancedSettingsAsync(ct)); }
    [HttpPost("settings/form")] public async Task<IActionResult> AddField([FromBody] FieldBody? body, CancellationToken ct) { await Admin(ct); await _admin.AddFormFieldAsync(body?.Name, ct); return Ok(await _admin.AdvancedSettingsAsync(ct)); }
    [HttpDelete("settings/form/{index:int}")] public async Task<IActionResult> RemoveField(int index, CancellationToken ct) { await Admin(ct); await _admin.RemoveFormFieldAsync(index, ct); return Ok(await _admin.AdvancedSettingsAsync(ct)); }
    [HttpPut("settings/webhook")] public async Task<IActionResult> Webhook([FromBody] WebhookBody? body, CancellationToken ct) { var admin = await Admin(ct); await _admin.SetWebhookAsync(admin.Id, body?.Hook, ct); return Ok(await _admin.AdvancedSettingsAsync(ct)); }
    [HttpGet("activity")] public async Task<IActionResult> Activity(CancellationToken ct) { await Admin(ct); return Ok(await _admin.ActivityAsync(ct)); }

    private async Task<CurrentUser> Admin(CancellationToken ct)
    {
        var user = await _auth.CurrentAsync(Request.Cookies[SessionCookie.Name], ct);
        if (user.Role != "admin") throw new AppException(403, "Only the administrator can do this.");
        return user;
    }

    private static Guid Parse(string? value, string message) =>
        Guid.TryParse(value, out var id) ? id : throw new AppException(404, message);

    public sealed class BatchBody { public int Num { get; set; } public string? Name { get; set; } public string? Desc { get; set; } public string? Start { get; set; } public string? Status { get; set; } }
    public sealed class CourseBody { public string? Name { get; set; } public string? Cat { get; set; } public string? Desc { get; set; } }
    public sealed class ModuleBody { public string? Name { get; set; } public string? Desc { get; set; } public string? Cap { get; set; } }
    public sealed class AssignBody { public string? TeacherId { get; set; } }
    public sealed class EnrollBody { public List<string>? StudentIds { get; set; } }
    public sealed class StudentBody { public string? Name { get; set; } public string? Email { get; set; } public string? Track { get; set; } public string? Status { get; set; } public decimal? Attendance { get; set; } }
    public sealed class TeacherBody { public string? Name { get; set; } public string? Email { get; set; } public string? Role { get; set; } public string? Spec { get; set; } public string? Type { get; set; } }
    public sealed class ActiveBody { public bool Active { get; set; } }
    public sealed class SessionBody { public string? Topic { get; set; } public string? Section { get; set; } public string? Date { get; set; } public string? Time { get; set; } public int Mins { get; set; } public string? Link { get; set; } }
    public sealed class StatusBody { public string? Status { get; set; } }
    public sealed class ConvertBody { public string? SectionId { get; set; } public string? Password { get; set; } public string? ConfirmPassword { get; set; } }
    public sealed class DemoSessionBody { public string? Title { get; set; } public string? Date { get; set; } public string? Time { get; set; } public int Cap { get; set; } public string? Lead { get; set; } public string? Room { get; set; } public string? Link { get; set; } }
    public sealed class InvoiceBody { public string? Who { get; set; } public string? What { get; set; } public decimal Amt { get; set; } }
    public sealed class AnnouncementBody { public string? Subj { get; set; } public string? Msg { get; set; } public string? Aud { get; set; } }
    public sealed class MessageBody { public string? Teacher { get; set; } public string? Student { get; set; } public string? Body { get; set; } }
    public sealed class MeetingBody { public string? Title { get; set; } public string? Date { get; set; } public string? Time { get; set; } public int Mins { get; set; } public List<string>? Courses { get; set; } public List<string>? Teachers { get; set; } }
    public sealed class InviteBody { public string? Teacher { get; set; } }
    public sealed class SettingBody { public object? Value { get; set; } }
    public sealed class ModeBody { public string? Mode { get; set; } }
    public sealed class FieldBody { public string? Name { get; set; } }
    public sealed class WebhookBody { public string? Hook { get; set; } }
}
