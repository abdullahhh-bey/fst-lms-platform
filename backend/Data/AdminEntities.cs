namespace Data.Admin;

public sealed class Batch
{
    public Guid Id { get; set; }
    public int BatchNumber { get; set; }
    public string? Name { get; set; }
    public string? Description { get; set; }
    public DateOnly? StartsOn { get; set; }
    public string Status { get; set; } = "Upcoming";
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class Course
{
    public Guid Id { get; set; }
    public Guid BatchId { get; set; }
    public string Name { get; set; } = "";
    public string Category { get; set; } = "Technical";
    public string? Description { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class Section
{
    public Guid Id { get; set; }
    public Guid CourseId { get; set; }
    public Guid? TeacherId { get; set; }
    public string Name { get; set; } = "";
    public string? Description { get; set; }
    public int? Capacity { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class Enrollment
{
    public Guid SectionId { get; set; }
    public Guid StudentId { get; set; }
    public DateOnly EnrolledOn { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

public sealed class ClassSession
{
    public Guid Id { get; set; }
    public Guid SectionId { get; set; }
    public string Topic { get; set; } = "";
    public DateOnly SessionDate { get; set; }
    public TimeOnly StartsAt { get; set; }
    public int DurationMinutes { get; set; }
    public string? MeetingUrl { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class Meeting
{
    public Guid Id { get; set; }
    public string Title { get; set; } = "";
    public DateOnly MeetingDate { get; set; }
    public TimeOnly StartsAt { get; set; }
    public int DurationMinutes { get; set; }
    public Guid? SectionId { get; set; }
    public Guid? LessonId { get; set; }
    public Guid? OrganizerAccountId { get; set; }
    public string OrganizerRole { get; set; } = "admin";
    public string Status { get; set; } = "Scheduled";
    public bool AutoAttendance { get; set; }
    public string? AudienceLabel { get; set; }
    public DateTimeOffset? StartedAt { get; set; }
    public DateTimeOffset? EndedAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class MeetingCourse
{
    public Guid MeetingId { get; set; }
    public Guid CourseId { get; set; }
}

public sealed class MeetingInvitation
{
    public Guid Id { get; set; }
    public Guid MeetingId { get; set; }
    public Guid? TeacherId { get; set; }
    public Guid? StudentId { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

public sealed class MeetingJoinRequest
{
    public Guid Id { get; set; }
    public Guid MeetingId { get; set; }
    public Guid TeacherId { get; set; }
    public string Status { get; set; } = "pending";
    public DateTimeOffset RequestedAt { get; set; }
    public DateTimeOffset? AdmittedAt { get; set; }
}

public sealed class MeetingParticipant
{
    public Guid Id { get; set; }
    public Guid MeetingId { get; set; }
    public Guid? AccountId { get; set; }
    public string Role { get; set; } = "";
    public string DisplayName { get; set; } = "";
}

public sealed class MeetingPresence
{
    public Guid Id { get; set; }
    public Guid ParticipantId { get; set; }
    public DateTimeOffset JoinedAt { get; set; }
    public DateTimeOffset? LeftAt { get; set; }
}

public sealed class Message
{
    public Guid Id { get; set; }
    public string ThreadType { get; set; } = "";
    public Guid? TeacherId { get; set; }
    public Guid? StudentId { get; set; }
    public string Sender { get; set; } = "";
    public string Body { get; set; } = "";
    public bool ReadByRecipient { get; set; }
    public Guid? MeetingId { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

public sealed class Announcement
{
    public Guid Id { get; set; }
    public string AudienceType { get; set; } = "all";
    public Guid? BatchId { get; set; }
    public string Subject { get; set; } = "";
    public string Message { get; set; } = "";
    public int? RecipientCount { get; set; }
    public Guid? CreatedBy { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

public sealed class DemoRegistration
{
    public Guid Id { get; set; }
    public string Name { get; set; } = "";
    public string Email { get; set; } = "";
    public string? Phone { get; set; }
    public string? Track { get; set; }
    public string? Experience { get; set; }
    public string Status { get; set; } = "Pending";
    public Guid? StudentId { get; set; }
    public DateOnly RegisteredOn { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class DemoSession
{
    public Guid Id { get; set; }
    public string Title { get; set; } = "";
    public DateOnly SessionDate { get; set; }
    public TimeOnly StartsAt { get; set; }
    public int Capacity { get; set; }
    public int RegisteredCount { get; set; }
    public Guid? TeacherId { get; set; }
    public string? Room { get; set; }
    public string? MeetingUrl { get; set; }
    public string? Track { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class Invoice
{
    public Guid Id { get; set; }
    public string InvoiceNumber { get; set; } = "";
    public string Direction { get; set; } = "receivable";
    public Guid? StudentId { get; set; }
    public Guid? TeacherId { get; set; }
    public string CounterpartyName { get; set; } = "";
    public string Description { get; set; } = "";
    public decimal Amount { get; set; }
    public string Status { get; set; } = "Pending";
    public string? Method { get; set; }
    public DateOnly IssuedOn { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class InstitutionSetting
{
    public short Id { get; set; } = 1;
    public bool DemoRegistrationOpen { get; set; } = true;
    public bool WelcomeEmail { get; set; } = true;
    public bool EnforceSeatCapacity { get; set; } = true;
    public int DefaultCapacity { get; set; } = 30;
    public bool EmailOnRegistration { get; set; } = true;
    public bool EmailOnPayment { get; set; }
    public bool RemindFees { get; set; }
    public bool RemindSessions { get; set; }
    public bool RemindHomework { get; set; }
    public bool CertificatesEnabled { get; set; }
    public bool StripeEnabled { get; set; }
    public bool ZoomEnabled { get; set; }
    public bool SmtpEnabled { get; set; }
    public string? WebhookUrl { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class RegistrationFormField
{
    public Guid Id { get; set; }
    public int Position { get; set; }
    public string Name { get; set; } = "";
    public string Mode { get; set; } = "Optional";
    public bool Removable { get; set; } = true;
}
