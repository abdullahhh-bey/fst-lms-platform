namespace Data.Classroom;

public sealed class Lesson
{
    public Guid Id { get; set; }
    public Guid SectionId { get; set; }
    public string Title { get; set; } = "";
    public string? Description { get; set; }
    public int Position { get; set; }
    public string Status { get; set; } = "Draft";
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class StoredFile
{
    public Guid Id { get; set; }
    public string Bucket { get; set; } = "";
    public string ObjectKey { get; set; } = "";
    public string OriginalName { get; set; } = "";
    public string? ContentType { get; set; }
    public int ByteSize { get; set; }
    public string? ChecksumSha256 { get; set; }
    public Guid? UploadedBy { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

public sealed class Material
{
    public Guid Id { get; set; }
    public Guid LessonId { get; set; }
    public string MaterialType { get; set; } = "";
    public string Title { get; set; } = "";
    public string? Url { get; set; }
    public string? Note { get; set; }
    public Guid? FileId { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

public sealed class Assignment
{
    public Guid Id { get; set; }
    public Guid SectionId { get; set; }
    public Guid LessonId { get; set; }
    public string Title { get; set; } = "";
    public string? Description { get; set; }
    public DateOnly OpensOn { get; set; }
    public DateTimeOffset DueAt { get; set; }
    public int Points { get; set; }
    public string SubmissionType { get; set; } = "file";
    public string Status { get; set; } = "Draft";
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class Submission
{
    public Guid Id { get; set; }
    public Guid AssignmentId { get; set; }
    public Guid StudentId { get; set; }
    public string Status { get; set; } = "Submitted";
    public string? TextBody { get; set; }
    public Guid? FileId { get; set; }
    public decimal? Score { get; set; }
    public string? Feedback { get; set; }
    public DateTimeOffset SubmittedAt { get; set; }
    public DateTimeOffset? GradedAt { get; set; }
    public Guid? GradedBy { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class Quiz
{
    public Guid Id { get; set; }
    public Guid SectionId { get; set; }
    public string Title { get; set; } = "";
    public string? Instructions { get; set; }
    public string Status { get; set; } = "Draft";
    public DateOnly OpensOn { get; set; }
    public DateOnly ClosesOn { get; set; }
    public int DurationMinutes { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class QuizQuestion
{
    public Guid Id { get; set; }
    public Guid QuizId { get; set; }
    public int Position { get; set; }
    public string QuestionType { get; set; } = "";
    public string Body { get; set; } = "";
    public int Marks { get; set; }
    public bool? CorrectBoolean { get; set; }
    public string? ModelAnswer { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class QuizOption
{
    public Guid Id { get; set; }
    public Guid QuestionId { get; set; }
    public int Position { get; set; }
    public string Body { get; set; } = "";
    public bool IsCorrect { get; set; }
}

public sealed class QuizAttempt
{
    public Guid Id { get; set; }
    public Guid QuizId { get; set; }
    public Guid StudentId { get; set; }
    public string Status { get; set; } = "in_progress";
    public DateTimeOffset StartedAt { get; set; }
    public DateTimeOffset DeadlineAt { get; set; }
    public DateTimeOffset? SubmittedAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class QuizAttemptQuestion
{
    public Guid Id { get; set; }
    public Guid AttemptId { get; set; }
    public Guid? SourceQuestionId { get; set; }
    public int Position { get; set; }
    public string QuestionType { get; set; } = "";
    public string Body { get; set; } = "";
    public int Marks { get; set; }
    public bool? CorrectBoolean { get; set; }
    public string? ModelAnswer { get; set; }
}

public sealed class QuizAttemptOption
{
    public Guid Id { get; set; }
    public Guid AttemptQuestionId { get; set; }
    public Guid? SourceOptionId { get; set; }
    public int Position { get; set; }
    public string Body { get; set; } = "";
    public bool IsCorrect { get; set; }
}

public sealed class QuizAttemptResponse
{
    public Guid AttemptQuestionId { get; set; }
    public bool? BooleanAnswer { get; set; }
    public string? TextAnswer { get; set; }
    public bool MarkedForReview { get; set; }
    public int Revision { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class QuizResponseChoice
{
    public Guid AttemptQuestionId { get; set; }
    public Guid AttemptOptionId { get; set; }
}

public sealed class QuizQuestionScore
{
    public Guid AttemptQuestionId { get; set; }
    public decimal Points { get; set; }
    public Guid? GradedBy { get; set; }
    public DateTimeOffset? GradedAt { get; set; }
}

public sealed class AttendanceRecord
{
    public Guid Id { get; set; }
    public Guid SectionId { get; set; }
    public Guid LessonId { get; set; }
    public DateOnly AttendanceDate { get; set; }
    public string Source { get; set; } = "manual";
    public Guid? MeetingId { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class AttendanceEntry
{
    public Guid RecordId { get; set; }
    public Guid StudentId { get; set; }
    public bool Present { get; set; }
}

public sealed class TeacherAnnouncement
{
    public Guid Id { get; set; }
    public Guid TeacherId { get; set; }
    public Guid SectionId { get; set; }
    public string Subject { get; set; } = "";
    public string Message { get; set; } = "";
    public DateTimeOffset CreatedAt { get; set; }
}
