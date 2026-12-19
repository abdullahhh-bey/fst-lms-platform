using FutureSort.Lms.Api.Security;
using FutureSort.Lms.Application.Auth;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace FutureSort.Lms.Api.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController : ControllerBase
{
    private readonly AuthService _auth;
    private readonly IWebHostEnvironment _environment;

    public AuthController(AuthService auth, IWebHostEnvironment environment)
    {
        _auth = auth;
        _environment = environment;
    }

    [HttpPost("login")]
    [EnableRateLimiting("login")]
    public async Task<IActionResult> Login([FromBody] LoginBody? body, CancellationToken cancellationToken)
    {
        var result = await _auth.LoginAsync(body?.Email, body?.Password, body?.Portal, cancellationToken);
        Response.Cookies.Append(SessionCookie.Name, result.Token, SessionCookie.Options(!_environment.IsDevelopment(), result.ExpiresAt));
        return Ok(result.User);
    }

    [HttpPost("logout")]
    public async Task<IActionResult> Logout(CancellationToken cancellationToken)
    {
        await _auth.LogoutAsync(Request.Cookies[SessionCookie.Name], cancellationToken);
        Response.Cookies.Delete(SessionCookie.Name, SessionCookie.Options(!_environment.IsDevelopment()));
        return Ok(new { ok = true });
    }

    [HttpGet("me")]
    public async Task<IActionResult> Me(CancellationToken cancellationToken) =>
        Ok(await _auth.CurrentAsync(Request.Cookies[SessionCookie.Name], cancellationToken));

    [HttpPost("change-password")]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordBody? body, CancellationToken cancellationToken)
    {
        await _auth.ChangePasswordAsync(Request.Cookies[SessionCookie.Name], body?.Current, body?.Next, body?.Confirm, cancellationToken);
        return Ok(new { ok = true });
    }

    [HttpPost("forgot-password")]
    [EnableRateLimiting("forgot")]
    public async Task<IActionResult> ForgotPassword([FromBody] EmailBody? body, CancellationToken cancellationToken)
    {
        await _auth.ForgotPasswordAsync(body?.Email, cancellationToken);
        return Ok(new { message = "If that email belongs to a student account, we sent a reset link. It expires in 30 minutes." });
    }

    [HttpGet("reset-password")]
    public async Task<IActionResult> ValidateReset([FromQuery] string? token, CancellationToken cancellationToken)
    {
        await _auth.EnsureResetTokenAsync(token, cancellationToken);
        return Ok(new { valid = true });
    }

    [HttpPost("reset-password")]
    [EnableRateLimiting("forgot")]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordBody? body, CancellationToken cancellationToken)
    {
        await _auth.ResetPasswordAsync(body?.Token, body?.Password, body?.ConfirmPassword, cancellationToken);
        return Ok(new { message = "Password updated. Sign in with your new password." });
    }

    public sealed class LoginBody
    {
        public string? Email { get; set; }
        public string? Password { get; set; }
        public string? Portal { get; set; }
    }

    public sealed class EmailBody
    {
        public string? Email { get; set; }
    }

    public sealed class ChangePasswordBody
    {
        public string? Current { get; set; }
        public string? Next { get; set; }
        public string? Confirm { get; set; }
    }

    public sealed class ResetPasswordBody
    {
        public string? Token { get; set; }
        public string? Password { get; set; }
        public string? ConfirmPassword { get; set; }
    }
}
