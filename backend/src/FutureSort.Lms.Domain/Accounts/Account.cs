namespace FutureSort.Lms.Domain.Accounts;

public sealed class Account
{
    public Guid Id { get; set; }
    public string Email { get; set; } = "";
    public string Role { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public bool Active { get; set; } = true;
    public string? AdminRole { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public Student? Student { get; set; }
    public Teacher? Teacher { get; set; }
    public ICollection<AuthSession> Sessions { get; set; } = new List<AuthSession>();
    public ICollection<PasswordResetToken> ResetTokens { get; set; } = new List<PasswordResetToken>();
}

public sealed class Student
{
    public Guid Id { get; set; }
    public Guid AccountId { get; set; }
    public string StudentCode { get; set; } = "";
    public string Name { get; set; } = "";
    public string Status { get; set; } = "Active";
    public string? Track { get; set; }
    public decimal? AttendancePercent { get; set; }
    public DateOnly? JoinedOn { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public Account? Account { get; set; }
}

public sealed class Teacher
{
    public Guid Id { get; set; }
    public Guid AccountId { get; set; }
    public string? FacultyCode { get; set; }
    public string Name { get; set; } = "";
    public string? JobTitle { get; set; }
    public string? Specialty { get; set; }
    public string EmploymentType { get; set; } = "Full-time";
    public bool Active { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public Account? Account { get; set; }
}

public sealed class AuthSession
{
    public Guid Id { get; set; }
    public Guid AccountId { get; set; }
    public string TokenHash { get; set; } = "";
    public DateTimeOffset ExpiresAt { get; set; }
    public DateTimeOffset? RevokedAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public Account? Account { get; set; }
}

public sealed class PasswordResetToken
{
    public Guid Id { get; set; }
    public Guid AccountId { get; set; }
    public string TokenHash { get; set; } = "";
    public DateTimeOffset ExpiresAt { get; set; }
    public DateTimeOffset? UsedAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public Account? Account { get; set; }
}

public sealed class ActivityEntry
{
    public Guid Id { get; set; }
    public DateTimeOffset OccurredAt { get; set; }
    public Guid? ActorAccountId { get; set; }
    public string Action { get; set; } = "";
    public string? Detail { get; set; }
}
