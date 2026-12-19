using FutureSort.Lms.Application.Auth;
using Microsoft.Extensions.Options;

namespace FutureSort.Lms.Application.Tests;

public sealed class PasswordPolicyTests
{
    [Theory]
    [InlineData("short1A")]
    [InlineData("alllowercase1")]
    [InlineData("ALLUPPERCASE1")]
    [InlineData("NoDigitsHere")]
    public void Rejects_weak_passwords(string password)
    {
        var errors = PasswordPolicy.Validate(password, "password");
        Assert.True(errors.ContainsKey("password"));
    }

    [Fact]
    public void Accepts_a_mixed_password()
    {
        Assert.Empty(PasswordPolicy.Validate("Student@123", "password"));
    }
}

public sealed class AuthServiceTests
{
    [Fact]
    public async Task Login_rejects_a_wrong_password_without_naming_the_reason()
    {
        var directory = new FakeDirectory(Student("hash:Student@123"));
        var service = Service(directory, new FakeEmail());
        var error = await Assert.ThrowsAsync<AppException>(() => service.LoginAsync("hina.malik@example.com", "Wrong@123", "student", CancellationToken.None));
        Assert.Equal(401, error.Status);
        Assert.Equal("Email or password is incorrect, or the account is inactive.", error.Message);
    }

    [Fact]
    public async Task Login_rejects_an_inactive_student_with_the_same_message()
    {
        var directory = new FakeDirectory(Student("hash:Student@123", "Pending Fee"));
        var service = Service(directory, new FakeEmail());
        var error = await Assert.ThrowsAsync<AppException>(() => service.LoginAsync("hina.malik@example.com", "Student@123", "student", CancellationToken.None));
        Assert.Equal(401, error.Status);
    }

    [Fact]
    public async Task Forgot_password_emails_only_an_active_student_and_reset_works_once()
    {
        var directory = new FakeDirectory(Student("hash:Student@123"));
        var email = new FakeEmail { IsConfigured = true };
        var service = Service(directory, email);

        await service.ForgotPasswordAsync("missing@example.com", CancellationToken.None);
        Assert.Null(email.LastUrl);

        await service.ForgotPasswordAsync("hina.malik@example.com", CancellationToken.None);
        Assert.Contains("/student/reset-password?token=", email.LastUrl);
        var token = email.LastUrl!.Split("token=")[1];

        await service.EnsureResetTokenAsync(token, CancellationToken.None);
        await service.ResetPasswordAsync(token, "NewPass123", "NewPass123", CancellationToken.None);
        Assert.Equal("hash:NewPass123", directory.PasswordHash);

        var again = await Assert.ThrowsAsync<AppException>(() => service.ResetPasswordAsync(token, "OtherPass123", "OtherPass123", CancellationToken.None));
        Assert.Equal(400, again.Status);

        var login = await service.LoginAsync("hina.malik@example.com", "NewPass123", "student", CancellationToken.None);
        Assert.Equal("student", login.User.Role);
    }

    [Fact]
    public async Task Reset_rejects_a_password_that_breaks_the_rules()
    {
        var directory = new FakeDirectory(Student("hash:Student@123"));
        var email = new FakeEmail { IsConfigured = true };
        var service = Service(directory, email);
        await service.ForgotPasswordAsync("hina.malik@example.com", CancellationToken.None);
        var token = email.LastUrl!.Split("token=")[1];
        var error = await Assert.ThrowsAsync<AppException>(() => service.ResetPasswordAsync(token, "short", "short", CancellationToken.None));
        Assert.Equal(422, error.Status);
        Assert.True(error.Fields!.ContainsKey("password"));
    }

    [Fact]
    public async Task Teacher_email_does_not_receive_a_student_reset()
    {
        var teacher = Student("hash:Teacher@123");
        teacher = teacher with { Role = "teacher", StudentStatus = null, TeacherActive = true, DisplayName = "Sarah" };
        var email = new FakeEmail { IsConfigured = true };
        var service = Service(new FakeDirectory(teacher), email);
        await service.ForgotPasswordAsync(teacher.Email, CancellationToken.None);
        Assert.Null(email.LastUrl);
    }

    private static AuthService Service(FakeDirectory directory, FakeEmail email) => new(
        directory,
        new FakeHasher(),
        new FutureSort.Lms.Infrastructure.Security.SecureTokens(),
        new OpenGuard(),
        email,
        new FixedClock(DateTimeOffset.Parse("2026-12-18T12:00:00Z")),
        Options.Create(new AuthOptions { FrontendBaseUrl = "http://127.0.0.1:5173", ResetTokenMinutes = 30, SessionHours = 8 }));

    private static AccountRecord Student(string hash, string status = "Active") => new(
        Guid.NewGuid(), "hina.malik@example.com", "student", hash, true, null, "Hina Malik", null, status);

    private sealed class OpenGuard : ILoginGuard
    {
        public bool IsLocked(string email) => false;
        public void RecordFailure(string email) { }
        public void RecordSuccess(string email) { }
    }

    private sealed class FixedClock : IClock
    {
        public FixedClock(DateTimeOffset now) => UtcNow = now;
        public DateTimeOffset UtcNow { get; }
    }

    private sealed class FakeHasher : IPasswordHasher
    {
        public string UnusableHash => "unusable";
        public Task<string> HashAsync(string password, CancellationToken cancellationToken) => Task.FromResult("hash:" + password);
        public Task<bool> VerifyAsync(string password, string encodedHash, CancellationToken cancellationToken) => Task.FromResult(encodedHash == "hash:" + password);
    }

    private sealed class FakeEmail : IEmailSender
    {
        public bool IsConfigured { get; set; }
        public string? LastUrl { get; private set; }
        public Task SendPasswordResetAsync(string toEmail, string toName, string resetUrl, TimeSpan lifetime, CancellationToken cancellationToken)
        {
            LastUrl = resetUrl;
            return Task.CompletedTask;
        }
    }

    private sealed class FakeDirectory : IAccountDirectory
    {
        private readonly AccountRecord? _account;
        private readonly Dictionary<string, SessionRecord> _sessions = new();
        private ResetTokenRecord? _reset;
        public string? PasswordHash { get; private set; }

        public FakeDirectory(AccountRecord account)
        {
            _account = account;
            PasswordHash = account.PasswordHash;
        }

        public Task<AccountRecord?> FindByEmailAsync(string email, CancellationToken cancellationToken) =>
            Task.FromResult(_account is not null && _account.Email == email ? _account with { PasswordHash = PasswordHash! } : null);

        public Task<SessionRecord?> FindSessionAsync(string tokenHash, CancellationToken cancellationToken) =>
            Task.FromResult(_sessions.TryGetValue(tokenHash, out var session) ? session with { Account = session.Account with { PasswordHash = PasswordHash! } } : null);

        public Task CreateSessionAsync(Guid accountId, string tokenHash, DateTimeOffset expiresAt, CancellationToken cancellationToken)
        {
            _sessions[tokenHash] = new SessionRecord(Guid.NewGuid(), accountId, tokenHash, expiresAt, null, _account! with { PasswordHash = PasswordHash! });
            return Task.CompletedTask;
        }

        public Task RevokeSessionAsync(Guid sessionId, DateTimeOffset revokedAt, CancellationToken cancellationToken) => Task.CompletedTask;

        public Task IssueResetTokenAsync(Guid accountId, string tokenHash, DateTimeOffset expiresAt, DateTimeOffset now, CancellationToken cancellationToken)
        {
            _reset = new ResetTokenRecord(Guid.NewGuid(), accountId, expiresAt, null, "student", true, _account!.Email, _account.DisplayName ?? _account.Email);
            _sessions["reset:" + tokenHash] = new SessionRecord(_reset.Id, accountId, tokenHash, expiresAt, null, _account);
            return Task.CompletedTask;
        }

        public Task VoidResetTokenAsync(string tokenHash, DateTimeOffset now, CancellationToken cancellationToken)
        {
            if (_reset is not null) _reset = _reset with { UsedAt = now };
            return Task.CompletedTask;
        }

        public Task<ResetTokenRecord?> FindResetTokenAsync(string tokenHash, CancellationToken cancellationToken) =>
            Task.FromResult(_sessions.ContainsKey("reset:" + tokenHash) ? _reset : null);

        public Task CompleteResetAsync(Guid tokenId, Guid accountId, string passwordHash, DateTimeOffset now, CancellationToken cancellationToken)
        {
            if (_reset is null || _reset.Id != tokenId || _reset.UsedAt is not null) throw new AppException(400, "This reset link is invalid or has expired.");
            PasswordHash = passwordHash;
            _reset = _reset with { UsedAt = now };
            return Task.CompletedTask;
        }

        public Task ChangePasswordAsync(Guid accountId, string keepTokenHash, string passwordHash, DateTimeOffset now, CancellationToken cancellationToken)
        {
            PasswordHash = passwordHash;
            return Task.CompletedTask;
        }

        public Task WriteActivityAsync(Guid? actorAccountId, string action, CancellationToken cancellationToken) => Task.CompletedTask;
    }
}
