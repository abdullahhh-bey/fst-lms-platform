using Application.Auth;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Presentation.Security;

namespace Presentation.Controllers;

[ApiController]
[Route("api/admin")]
[EnableRateLimiting("admin")]
public sealed class AdminAccountsController : ControllerBase
{
    private readonly AccountAdminService _accounts;

    public AdminAccountsController(AccountAdminService accounts) => _accounts = accounts;

    [HttpPost("teachers")]
    public async Task<IActionResult> CreateTeacher([FromBody] CreateTeacherBody? body, CancellationToken cancellationToken)
    {
        var created = await _accounts.CreateTeacherAsync(
            Request.Cookies[SessionCookie.Name],
            new CreateTeacherAccount(body?.Name, body?.Email, body?.Password, body?.ConfirmPassword, body?.JobTitle, body?.Specialty, body?.EmploymentType),
            cancellationToken);
        return Ok(new { id = created.Id, name = created.Name, email = created.Email, role = created.Role, code = created.Code, message = "Teacher created. The welcome email was sent." });
    }

    [HttpPost("teachers/{id:guid}/password")]
    public async Task<IActionResult> SetTeacherPassword(Guid id, [FromBody] TeacherPasswordBody? body, CancellationToken cancellationToken)
    {
        await _accounts.SetTeacherPasswordAsync(Request.Cookies[SessionCookie.Name], id, body?.Password, body?.ConfirmPassword, cancellationToken);
        return Ok(new { ok = true, message = "Teacher password updated. Share the new password with them directly." });
    }

    [HttpPost("students")]
    public async Task<IActionResult> CreateStudent([FromBody] CreateStudentBody? body, CancellationToken cancellationToken)
    {
        var created = await _accounts.CreateStudentAsync(
            Request.Cookies[SessionCookie.Name],
            new CreateStudentAccount(body?.Name, body?.Email, body?.Password, body?.ConfirmPassword, body?.Track, body?.Status),
            cancellationToken);
        return Ok(new { id = created.Id, name = created.Name, email = created.Email, role = created.Role, code = created.Code, message = "Student created. The welcome email was sent." });
    }

    public sealed class CreateTeacherBody
    {
        public string? Name { get; set; }
        public string? Email { get; set; }
        public string? Password { get; set; }
        public string? ConfirmPassword { get; set; }
        public string? JobTitle { get; set; }
        public string? Specialty { get; set; }
        public string? EmploymentType { get; set; }
    }

    public sealed class TeacherPasswordBody
    {
        public string? Password { get; set; }
        public string? ConfirmPassword { get; set; }
    }

    public sealed class CreateStudentBody
    {
        public string? Name { get; set; }
        public string? Email { get; set; }
        public string? Password { get; set; }
        public string? ConfirmPassword { get; set; }
        public string? Track { get; set; }
        public string? Status { get; set; }
    }
}
