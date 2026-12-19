namespace Application.Auth;

public sealed record AccountRecord(
    Guid AccountId,
    string Email,
    string Role,
    string PasswordHash,
    bool Active,
    string? AdminRole,
    string? DisplayName,
    bool? TeacherActive,
    string? StudentStatus);

public sealed record SessionRecord(
    Guid SessionId,
    Guid AccountId,
    string TokenHash,
    DateTimeOffset ExpiresAt,
    DateTimeOffset? RevokedAt,
    AccountRecord Account);

public sealed record ResetTokenRecord(
    Guid Id,
    Guid AccountId,
    DateTimeOffset ExpiresAt,
    DateTimeOffset? UsedAt,
    string Role,
    bool Active,
    string Email,
    string Name);

public sealed record CurrentUser(Guid Id, string Name, string Email, string Role);

public sealed record LoginSuccess(string Token, DateTimeOffset ExpiresAt, CurrentUser User);

public sealed record CreatedAccount(Guid Id, string Name, string Email, string Role, string Code);

public sealed record TeacherAccountRef(Guid TeacherId, Guid AccountId, string Name);

public sealed record CreateTeacherAccount(
    string? Name,
    string? Email,
    string? Password,
    string? ConfirmPassword,
    string? JobTitle,
    string? Specialty,
    string? EmploymentType);

public sealed record CreateStudentAccount(
    string? Name,
    string? Email,
    string? Password,
    string? ConfirmPassword,
    string? Track,
    string? Status);

public interface IClock
{
    DateTimeOffset UtcNow { get; }
}

public interface ISecureTokens
{
    string Create();
    string Hash(string token);
}

public interface IPasswordHasher
{
    string UnusableHash { get; }
    Task<string> HashAsync(string password, CancellationToken cancellationToken);
    Task<bool> VerifyAsync(string password, string encodedHash, CancellationToken cancellationToken);
}

public interface ILoginGuard
{
    bool IsLocked(string email);
    void RecordFailure(string email);
    void RecordSuccess(string email);
}

public interface IEmailSender
{
    bool IsConfigured { get; }
    Task SendPasswordResetAsync(string toEmail, string toName, string resetUrl, TimeSpan lifetime, CancellationToken cancellationToken);
    Task SendWelcomeAsync(string toEmail, string toName, string password, string portalUrl, string role, CancellationToken cancellationToken);
}

public sealed record WelcomeMail(string ToEmail, string ToName, string Password, string PortalUrl, string Role);

public interface IWelcomeMailQueue
{
    Task SendAndWaitAsync(WelcomeMail mail, CancellationToken cancellationToken);
}

public interface IAccountDirectory
{
    Task<AccountRecord?> FindByEmailAsync(string email, CancellationToken cancellationToken);
    Task<SessionRecord?> FindSessionAsync(string tokenHash, CancellationToken cancellationToken);
    Task CreateSessionAsync(Guid accountId, string tokenHash, DateTimeOffset expiresAt, CancellationToken cancellationToken);
    Task RevokeSessionAsync(Guid sessionId, DateTimeOffset revokedAt, CancellationToken cancellationToken);
    Task IssueResetTokenAsync(Guid accountId, string tokenHash, DateTimeOffset expiresAt, DateTimeOffset now, CancellationToken cancellationToken);
    Task VoidResetTokenAsync(string tokenHash, DateTimeOffset now, CancellationToken cancellationToken);
    Task<ResetTokenRecord?> FindResetTokenAsync(string tokenHash, CancellationToken cancellationToken);
    Task CompleteResetAsync(Guid tokenId, Guid accountId, string passwordHash, DateTimeOffset now, CancellationToken cancellationToken);
    Task ChangePasswordAsync(Guid accountId, string keepTokenHash, string passwordHash, DateTimeOffset now, CancellationToken cancellationToken);
    Task WriteActivityAsync(Guid? actorAccountId, string action, CancellationToken cancellationToken);
    Task<bool> EmailTakenAsync(string email, CancellationToken cancellationToken);
    Task<CreatedAccount> CreateTeacherAccountAsync(string email, string passwordHash, string name, string? jobTitle, string? specialty, string employmentType, CancellationToken cancellationToken);
    Task<CreatedAccount> CreateStudentAccountAsync(string email, string passwordHash, string name, string? track, string status, CancellationToken cancellationToken);
    Task<TeacherAccountRef?> FindTeacherAccountAsync(Guid teacherId, CancellationToken cancellationToken);
}
