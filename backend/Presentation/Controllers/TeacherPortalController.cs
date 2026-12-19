using Application.Files;
using Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Presentation.Security;

namespace Presentation.Controllers;

[ApiController]
[Route("api/teacher")]
[EnableRateLimiting("teacher")]
public sealed class TeacherPortalController : ControllerBase
{
    private readonly TeacherPortalService _teachers;

    public TeacherPortalController(TeacherPortalService teachers) => _teachers = teachers;

    private string? Token => Request.Cookies[SessionCookie.Name];

    [HttpGet("profile")]
    public async Task<IActionResult> Profile(CancellationToken ct) => Ok(await _teachers.ProfileAsync(Token, ct));

    [HttpPut("profile")]
    public async Task<IActionResult> UpdateProfile([FromBody] TeacherProfileBody? body, CancellationToken ct) =>
        Ok(await _teachers.UpdateProfileAsync(Token, body?.Name, body?.Spec, ct));

    [HttpGet("dashboard")] public async Task<IActionResult> Dashboard(CancellationToken ct) => Ok(await _teachers.DashboardAsync(Token, ct));
    [HttpGet("classes")] public async Task<IActionResult> Classes(CancellationToken ct) => Ok(await _teachers.ClassesAsync(Token, ct));
    [HttpGet("directory")] public async Task<IActionResult> Directory(CancellationToken ct) => Ok(await _teachers.DirectoryAsync(Token, ct));
    [HttpGet("sections/{id:guid}")] public async Task<IActionResult> Section(Guid id, CancellationToken ct) => Ok(await _teachers.SectionAsync(Token, id, ct));

    [HttpPost("sections/{id:guid}/lessons")]
    public async Task<IActionResult> CreateLesson(Guid id, [FromBody] LessonBody? body, CancellationToken ct) =>
        Ok(await _teachers.CreateLessonAsync(Token, id, body?.Title, body?.Desc, ct));

    [HttpPut("lessons/{id:guid}")]
    public async Task<IActionResult> UpdateLesson(Guid id, [FromBody] LessonBody? body, CancellationToken ct)
    {
        await _teachers.UpdateLessonAsync(Token, id, body?.Title, body?.Desc, body?.Status, ct);
        return Ok(new { ok = true });
    }

    [HttpPost("lessons/{id:guid}/move")]
    public async Task<IActionResult> MoveLesson(Guid id, [FromBody] MoveBody? body, CancellationToken ct)
    {
        await _teachers.MoveLessonAsync(Token, id, body?.Direction ?? 0, ct);
        return Ok(new { ok = true });
    }

    [HttpDelete("lessons/{id:guid}")]
    public async Task<IActionResult> DeleteLesson(Guid id, CancellationToken ct)
    {
        await _teachers.DeleteLessonAsync(Token, id, ct);
        return Ok(new { ok = true });
    }

    [HttpPost("materials")]
    [RequestSizeLimit(12_000_000)]
    public async Task<IActionResult> AddMaterial([FromForm] MaterialForm form, CancellationToken ct)
    {
        await using var stream = form.File?.OpenReadStream();
        return Ok(await _teachers.AddMaterialAsync(Token, form.Lesson, form.Type, form.Title, form.Url, form.Text, form.File?.FileName, form.File?.ContentType, stream, form.File?.Length ?? 0, await _teachers.CurrentAccountIdAsync(Token, ct), ct));
    }

    [HttpDelete("materials/{id:guid}")]
    public async Task<IActionResult> DeleteMaterial(Guid id, CancellationToken ct)
    {
        await _teachers.DeleteMaterialAsync(Token, id, ct);
        return Ok(new { ok = true });
    }

    [HttpGet("materials/{id:guid}/file")]
    public async Task<IActionResult> MaterialFile(Guid id, CancellationToken ct) => FileResult(await _teachers.MaterialFileAsync(Token, id, ct));

    [HttpGet("assignments")] public async Task<IActionResult> Assignments(CancellationToken ct) => Ok(await _teachers.AssignmentsAsync(Token, ct));
    [HttpGet("assignments/{id:guid}")] public async Task<IActionResult> Assignment(Guid id, CancellationToken ct) => Ok(await _teachers.AssignmentAsync(Token, id, ct));

    [HttpPost("assignments")]
    public async Task<IActionResult> CreateAssignment([FromBody] AssignmentBody? body, CancellationToken ct) =>
        Ok(await _teachers.CreateAssignmentAsync(Token, (body ?? new AssignmentBody()).ToInput(), ct));

    [HttpPut("assignments/{id:guid}")]
    public async Task<IActionResult> UpdateAssignment(Guid id, [FromBody] AssignmentBody? body, CancellationToken ct)
    {
        await _teachers.UpdateAssignmentAsync(Token, id, (body ?? new AssignmentBody()).ToInput(), ct);
        return Ok(new { ok = true });
    }

    [HttpDelete("assignments/{id:guid}")]
    public async Task<IActionResult> DeleteAssignment(Guid id, CancellationToken ct)
    {
        await _teachers.DeleteAssignmentAsync(Token, id, ct);
        return Ok(new { ok = true });
    }

    [HttpPost("assignments/{id:guid}/grade")]
    public async Task<IActionResult> Grade(Guid id, [FromBody] GradeBody? body, CancellationToken ct)
    {
        if (!Guid.TryParse(body?.Student, out var studentId)) throw new Application.Auth.AppException(404, "Student not found.");
        await _teachers.GradeSubmissionAsync(Token, id, studentId, body?.Score, body?.Feedback, ct);
        return Ok(new { ok = true });
    }

    [HttpGet("assignments/{id:guid}/submissions/{studentId:guid}/file")]
    public async Task<IActionResult> SubmissionFile(Guid id, Guid studentId, CancellationToken ct) =>
        FileResult(await _teachers.SubmissionFileAsync(Token, id, studentId, ct));

    [HttpGet("quizzes")] public async Task<IActionResult> Quizzes(CancellationToken ct) => Ok(await _teachers.QuizzesAsync(Token, ct));
    [HttpGet("quizzes/{id:guid}")] public async Task<IActionResult> Quiz(Guid id, CancellationToken ct) => Ok(await _teachers.QuizAsync(Token, id, ct));

    [HttpPost("quizzes")]
    public async Task<IActionResult> CreateQuiz([FromBody] QuizBody? body, CancellationToken ct) =>
        Ok(await _teachers.CreateQuizAsync(Token, (body ?? new QuizBody()).ToInput(), ct));

    [HttpPut("quizzes/{id:guid}")]
    public async Task<IActionResult> UpdateQuiz(Guid id, [FromBody] QuizBody? body, CancellationToken ct)
    {
        await _teachers.UpdateQuizAsync(Token, id, (body ?? new QuizBody()).ToInput(), ct);
        return Ok(new { ok = true });
    }

    [HttpDelete("quizzes/{id:guid}")]
    public async Task<IActionResult> DeleteQuiz(Guid id, CancellationToken ct)
    {
        await _teachers.DeleteQuizAsync(Token, id, ct);
        return Ok(new { ok = true });
    }

    [HttpPost("quizzes/{id:guid}/status")]
    public async Task<IActionResult> QuizStatus(Guid id, [FromBody] StatusBody? body, CancellationToken ct)
    {
        await _teachers.SetQuizStatusAsync(Token, id, body?.Status, ct);
        return Ok(new { ok = true });
    }

    [HttpPost("quizzes/{id:guid}/questions")]
    public async Task<IActionResult> SaveQuestion(Guid id, [FromBody] QuestionBody? body, CancellationToken ct)
    {
        await _teachers.SaveQuestionAsync(Token, id, (body ?? new QuestionBody()).ToInput(), ct);
        return Ok(new { ok = true });
    }

    [HttpDelete("quizzes/{id:guid}/questions/{questionId:guid}")]
    public async Task<IActionResult> DeleteQuestion(Guid id, Guid questionId, CancellationToken ct)
    {
        await _teachers.DeleteQuestionAsync(Token, id, questionId, ct);
        return Ok(new { ok = true });
    }

    [HttpGet("quizzes/{id:guid}/attempts/{studentId:guid}")]
    public async Task<IActionResult> Attempt(Guid id, Guid studentId, CancellationToken ct) =>
        Ok(await _teachers.AttemptAsync(Token, id, studentId, ct));

    [HttpPost("quizzes/{id:guid}/attempts/{studentId:guid}/grade")]
    public async Task<IActionResult> GradeAnswer(Guid id, Guid studentId, [FromBody] AnswerGradeBody? body, CancellationToken ct)
    {
        if (!Guid.TryParse(body?.Question, out var questionId)) throw new Application.Auth.AppException(404, "Question not found.");
        await _teachers.GradeAnswerAsync(Token, id, studentId, questionId, body?.Score, ct);
        return Ok(new { ok = true });
    }

    [HttpGet("announcements")] public async Task<IActionResult> Announcements(CancellationToken ct) => Ok(await _teachers.AnnouncementsAsync(Token, ct));

    [HttpPost("announcements")]
    public async Task<IActionResult> PostAnnouncement([FromBody] AnnouncementBody? body, CancellationToken ct) =>
        Ok(await _teachers.PostAnnouncementAsync(Token, body?.Section, body?.Subj, body?.Msg, ct));

    [HttpGet("queries")] public async Task<IActionResult> Conversations(CancellationToken ct) => Ok(await _teachers.ConversationsAsync(Token, ct));
    [HttpGet("queries/admin")] public async Task<IActionResult> AdminConversation(CancellationToken ct) => Ok(await _teachers.AdminConversationAsync(Token, ct));
    [HttpPost("queries/admin")] public async Task<IActionResult> SendAdmin([FromBody] MessageBody? body, CancellationToken ct) => Ok(await _teachers.SendAdminMessageAsync(Token, body?.Body, ct));
    [HttpGet("queries/{studentId:guid}")] public async Task<IActionResult> Conversation(Guid studentId, CancellationToken ct) => Ok(await _teachers.ConversationAsync(Token, studentId, ct));
    [HttpPost("queries/{studentId:guid}")] public async Task<IActionResult> SendStudent(Guid studentId, [FromBody] MessageBody? body, CancellationToken ct) => Ok(await _teachers.SendStudentMessageAsync(Token, studentId, body?.Body, ct));

    [HttpGet("sections/{sectionId:guid}/classes/{lessonId:guid}/attendance")]
    public async Task<IActionResult> Attendance(Guid sectionId, Guid lessonId, [FromQuery] string? date, CancellationToken ct) =>
        Ok(await _teachers.AttendanceAsync(Token, sectionId, lessonId, date, ct));

    [HttpGet("sections/{sectionId:guid}/classes/{lessonId:guid}/attendance/history")]
    public async Task<IActionResult> AttendanceHistory(Guid sectionId, Guid lessonId, CancellationToken ct) =>
        Ok(await _teachers.AttendanceHistoryAsync(Token, sectionId, lessonId, ct));

    [HttpPut("sections/{sectionId:guid}/classes/{lessonId:guid}/attendance")]
    public async Task<IActionResult> SaveAttendance(Guid sectionId, Guid lessonId, [FromBody] AttendanceBody? body, CancellationToken ct) =>
        Ok(await _teachers.SaveAttendanceAsync(Token, sectionId, lessonId, body?.Date, body?.Students, ct));

    [HttpGet("meetings")] public async Task<IActionResult> Meetings(CancellationToken ct) => Ok(await _teachers.MeetingsAsync(Token, ct));
    [HttpPost("meetings")] public async Task<IActionResult> CreateMeeting([FromBody] MeetingBody? body, CancellationToken ct) => Ok(await _teachers.CreateMeetingAsync(Token, (body ?? new MeetingBody()).ToInput(), ct));
    [HttpPost("sections/{id:guid}/meetings")] public async Task<IActionResult> CreateModuleMeeting(Guid id, [FromBody] MeetingBody? body, CancellationToken ct) => Ok(await _teachers.CreateModuleMeetingAsync(Token, id, (body ?? new MeetingBody()).ToInput(), ct));
    [HttpGet("meetings/{id:guid}")] public async Task<IActionResult> MeetingRoom(Guid id, CancellationToken ct) => Ok(await _teachers.MeetingRoomAsync(Token, id, ct));
    [HttpPost("meetings/{id:guid}/start")] public async Task<IActionResult> StartMeeting(Guid id, CancellationToken ct) => Ok(await _teachers.StartMeetingAsync(Token, id, ct));
    [HttpPost("meetings/{id:guid}/request-access")] public async Task<IActionResult> RequestJoin(Guid id, CancellationToken ct) => Ok(await _teachers.RequestJoinAsync(Token, id, ct));
    [HttpPost("meetings/{id:guid}/join")] public async Task<IActionResult> JoinMeeting(Guid id, CancellationToken ct) => Ok(await _teachers.JoinMeetingAsync(Token, id, ct));
    [HttpPost("meetings/{id:guid}/leave")] public async Task<IActionResult> LeaveMeeting(Guid id, CancellationToken ct) { await _teachers.LeaveMeetingAsync(Token, id, ct); return Ok(new { ok = true }); }
    [HttpPost("meetings/{id:guid}/end")] public async Task<IActionResult> EndMeeting(Guid id, CancellationToken ct) => Ok(await _teachers.EndMeetingAsync(Token, id, ct));

    private FileStreamResult FileResult(StoredObject file)
    {
        Response.Headers.ContentDisposition = $"attachment; filename=\"{file.FileName.Replace("\"", "")}\"";
        return File(file.Content, string.IsNullOrWhiteSpace(file.ContentType) ? "application/octet-stream" : file.ContentType, file.FileName);
    }

    public sealed class TeacherProfileBody { public string? Name { get; set; } public string? Spec { get; set; } }
    public sealed class LessonBody { public string? Title { get; set; } public string? Desc { get; set; } public string? Status { get; set; } }
    public sealed class MoveBody { public int Direction { get; set; } }
    public sealed class MaterialForm
    {
        public Guid Lesson { get; set; }
        public string? Type { get; set; }
        public string? Title { get; set; }
        public string? Url { get; set; }
        public string? Text { get; set; }
        public IFormFile? File { get; set; }
    }
    public sealed class AssignmentBody
    {
        public string? Lesson { get; set; }
        public string? Title { get; set; }
        public string? Desc { get; set; }
        public string? Opens { get; set; }
        public string? Due { get; set; }
        public string? DueTime { get; set; }
        public string? Pts { get; set; }
        public string? Type { get; set; }
        public string? Status { get; set; }
        public AssignmentInput ToInput() => new(Lesson, Title, Desc, Opens, Due, DueTime, Pts?.ToString(), Type, Status);
    }
    public sealed class GradeBody { public string? Student { get; set; } public string? Score { get; set; } public string? Feedback { get; set; } }
    public sealed class QuizBody
    {
        public string? Section { get; set; }
        public string? Title { get; set; }
        public string? Desc { get; set; }
        public string? Opens { get; set; }
        public string? Closes { get; set; }
        public string? Mins { get; set; }
        public QuizInput ToInput() => new(Section, Title, Desc, Opens, Closes, Mins);
    }
    public sealed class StatusBody { public string? Status { get; set; } }
    public sealed class QuestionBody
    {
        public string? Id { get; set; }
        public string? Type { get; set; }
        public string? Text { get; set; }
        public string? Marks { get; set; }
        public List<string>? Options { get; set; }
        public System.Text.Json.JsonElement Correct { get; set; }
        public string? Model { get; set; }
        public QuestionInput ToInput()
        {
            List<int>? indexes = null;
            bool? flag = null;
            string? text = null;
            if (Correct.ValueKind == System.Text.Json.JsonValueKind.Array)
                indexes = Correct.EnumerateArray().Select(item => item.TryGetInt32(out var number) ? number : -1).ToList();
            else if (Correct.ValueKind is System.Text.Json.JsonValueKind.True or System.Text.Json.JsonValueKind.False)
                flag = Correct.GetBoolean();
            else if (Correct.ValueKind == System.Text.Json.JsonValueKind.String)
                text = Correct.GetString();
            return new QuestionInput(Id, Type, Text, Marks, Options, indexes, flag, text, Model);
        }
    }
    public sealed class AnswerGradeBody { public string? Question { get; set; } public string? Score { get; set; } }
    public sealed class AnnouncementBody { public string? Section { get; set; } public string? Subj { get; set; } public string? Msg { get; set; } }
    public sealed class MessageBody { public string? Body { get; set; } }
    public sealed class AttendanceBody { public string? Date { get; set; } public List<AttendanceMark>? Students { get; set; } }
    public sealed class MeetingBody
    {
        public string? WithType { get; set; }
        public string? Section { get; set; }
        public string? Lesson { get; set; }
        public string? Title { get; set; }
        public string? Date { get; set; }
        public string? Time { get; set; }
        public string? Mins { get; set; }
        public MeetingCreateInput ToInput() => new(WithType, Section, Lesson, Title, Date, Time, Mins);
    }
}
