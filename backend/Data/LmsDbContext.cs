using Data.Accounts;
using Data.Admin;
using Data.Classroom;
using Microsoft.EntityFrameworkCore;

namespace Data;

public sealed class LmsDbContext : DbContext
{
    public LmsDbContext(DbContextOptions<LmsDbContext> options) : base(options) { }

    public DbSet<Account> Accounts => Set<Account>();
    public DbSet<Student> Students => Set<Student>();
    public DbSet<Teacher> Teachers => Set<Teacher>();
    public DbSet<AuthSession> AuthSessions => Set<AuthSession>();
    public DbSet<PasswordResetToken> PasswordResetTokens => Set<PasswordResetToken>();
    public DbSet<ActivityEntry> ActivityLog => Set<ActivityEntry>();
    public DbSet<Batch> Batches => Set<Batch>();
    public DbSet<Course> Courses => Set<Course>();
    public DbSet<Section> Sections => Set<Section>();
    public DbSet<Enrollment> Enrollments => Set<Enrollment>();
    public DbSet<ClassSession> ClassSessions => Set<ClassSession>();
    public DbSet<Meeting> Meetings => Set<Meeting>();
    public DbSet<MeetingCourse> MeetingCourses => Set<MeetingCourse>();
    public DbSet<MeetingInvitation> MeetingInvitations => Set<MeetingInvitation>();
    public DbSet<MeetingJoinRequest> MeetingJoinRequests => Set<MeetingJoinRequest>();
    public DbSet<MeetingParticipant> MeetingParticipants => Set<MeetingParticipant>();
    public DbSet<MeetingPresence> MeetingPresences => Set<MeetingPresence>();
    public DbSet<Message> Messages => Set<Message>();
    public DbSet<Announcement> Announcements => Set<Announcement>();
    public DbSet<DemoRegistration> DemoRegistrations => Set<DemoRegistration>();
    public DbSet<DemoSession> DemoSessions => Set<DemoSession>();
    public DbSet<Invoice> Invoices => Set<Invoice>();
    public DbSet<InstitutionSetting> InstitutionSettings => Set<InstitutionSetting>();
    public DbSet<RegistrationFormField> RegistrationFormFields => Set<RegistrationFormField>();
    public DbSet<Lesson> Lessons => Set<Lesson>();
    public DbSet<StoredFile> StoredFiles => Set<StoredFile>();
    public DbSet<Material> Materials => Set<Material>();
    public DbSet<Assignment> Assignments => Set<Assignment>();
    public DbSet<Submission> Submissions => Set<Submission>();
    public DbSet<Quiz> Quizzes => Set<Quiz>();
    public DbSet<QuizQuestion> QuizQuestions => Set<QuizQuestion>();
    public DbSet<QuizOption> QuizOptions => Set<QuizOption>();
    public DbSet<QuizAttempt> QuizAttempts => Set<QuizAttempt>();
    public DbSet<QuizAttemptQuestion> QuizAttemptQuestions => Set<QuizAttemptQuestion>();
    public DbSet<QuizAttemptOption> QuizAttemptOptions => Set<QuizAttemptOption>();
    public DbSet<QuizAttemptResponse> QuizAttemptResponses => Set<QuizAttemptResponse>();
    public DbSet<QuizResponseChoice> QuizResponseChoices => Set<QuizResponseChoice>();
    public DbSet<QuizQuestionScore> QuizQuestionScores => Set<QuizQuestionScore>();
    public DbSet<AttendanceRecord> AttendanceRecords => Set<AttendanceRecord>();
    public DbSet<AttendanceEntry> AttendanceEntries => Set<AttendanceEntry>();
    public DbSet<TeacherAnnouncement> TeacherAnnouncements => Set<TeacherAnnouncement>();

    public Task<bool> CanReachDatabaseAsync(CancellationToken cancellationToken) =>
        Database.CanConnectAsync(cancellationToken);

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Account>(entity =>
        {
            entity.ToTable("accounts");
            entity.HasKey(account => account.Id);
            entity.Property(account => account.Email).HasMaxLength(254);
            entity.HasOne(account => account.Student).WithOne(student => student.Account).HasForeignKey<Student>(student => student.AccountId);
            entity.HasOne(account => account.Teacher).WithOne(teacher => teacher.Account).HasForeignKey<Teacher>(teacher => teacher.AccountId);
        });
        modelBuilder.Entity<Student>(entity =>
        {
            entity.ToTable("students");
            entity.HasKey(student => student.Id);
            entity.Property(student => student.AttendancePercent).HasPrecision(5, 2);
        });
        modelBuilder.Entity<Teacher>().ToTable("teachers");
        modelBuilder.Entity<AuthSession>().ToTable("auth_sessions");
        modelBuilder.Entity<PasswordResetToken>().ToTable("password_reset_tokens");
        modelBuilder.Entity<ActivityEntry>(entity =>
        {
            entity.ToTable("activity_log");
            entity.Property(entry => entry.Detail).HasColumnType("jsonb");
        });
        modelBuilder.Entity<Batch>().ToTable("batches");
        modelBuilder.Entity<Course>().ToTable("courses");
        modelBuilder.Entity<Section>().ToTable("sections");
        modelBuilder.Entity<Enrollment>(entity =>
        {
            entity.ToTable("enrollments");
            entity.HasKey(enrollment => new { enrollment.SectionId, enrollment.StudentId });
        });
        modelBuilder.Entity<ClassSession>().ToTable("class_sessions");
        modelBuilder.Entity<Meeting>().ToTable("meetings");
        modelBuilder.Entity<MeetingCourse>(entity =>
        {
            entity.ToTable("meeting_courses");
            entity.HasKey(item => new { item.MeetingId, item.CourseId });
        });
        modelBuilder.Entity<MeetingInvitation>().ToTable("meeting_invitations");
        modelBuilder.Entity<MeetingJoinRequest>().ToTable("meeting_join_requests");
        modelBuilder.Entity<MeetingParticipant>().ToTable("meeting_participants");
        modelBuilder.Entity<MeetingPresence>().ToTable("meeting_presence");
        modelBuilder.Entity<Message>().ToTable("messages");
        modelBuilder.Entity<Announcement>().ToTable("announcements");
        modelBuilder.Entity<DemoRegistration>().ToTable("demo_registrations");
        modelBuilder.Entity<DemoSession>().ToTable("demo_sessions");
        modelBuilder.Entity<Invoice>(entity =>
        {
            entity.ToTable("invoices");
            entity.Property(invoice => invoice.Amount).HasPrecision(12, 2);
        });
        modelBuilder.Entity<InstitutionSetting>().ToTable("institution_settings");
        modelBuilder.Entity<RegistrationFormField>().ToTable("registration_form_fields");
        modelBuilder.Entity<Lesson>(entity =>
        {
            entity.ToTable("lessons");
            entity.HasOne<Section>().WithMany().HasForeignKey(item => item.SectionId).OnDelete(DeleteBehavior.Cascade);
        });
        modelBuilder.Entity<StoredFile>().ToTable("stored_files");
        modelBuilder.Entity<Material>(entity =>
        {
            entity.ToTable("materials");
            entity.HasOne<Lesson>().WithMany().HasForeignKey(item => item.LessonId).OnDelete(DeleteBehavior.Cascade);
            entity.HasOne<StoredFile>().WithMany().HasForeignKey(item => item.FileId).OnDelete(DeleteBehavior.Restrict);
        });
        modelBuilder.Entity<Assignment>(entity =>
        {
            entity.ToTable("assignments");
            entity.Property(item => item.Points).HasColumnName("points");
            entity.HasOne<Lesson>().WithMany().HasForeignKey(item => item.LessonId).OnDelete(DeleteBehavior.Restrict);
            entity.HasOne<Section>().WithMany().HasForeignKey(item => item.SectionId).OnDelete(DeleteBehavior.Cascade);
        });
        modelBuilder.Entity<Submission>(entity =>
        {
            entity.ToTable("submissions");
            entity.Property(item => item.Score).HasPrecision(8, 2);
            entity.HasOne<Assignment>().WithMany().HasForeignKey(item => item.AssignmentId).OnDelete(DeleteBehavior.Restrict);
            entity.HasOne<StoredFile>().WithMany().HasForeignKey(item => item.FileId).OnDelete(DeleteBehavior.Restrict);
        });
        modelBuilder.Entity<Quiz>(entity =>
        {
            entity.ToTable("quizzes");
            entity.HasOne<Section>().WithMany().HasForeignKey(item => item.SectionId).OnDelete(DeleteBehavior.Cascade);
        });
        modelBuilder.Entity<QuizQuestion>(entity =>
        {
            entity.ToTable("quiz_questions");
            entity.HasOne<Quiz>().WithMany().HasForeignKey(item => item.QuizId).OnDelete(DeleteBehavior.Cascade);
        });
        modelBuilder.Entity<QuizOption>(entity =>
        {
            entity.ToTable("quiz_options");
            entity.HasOne<QuizQuestion>().WithMany().HasForeignKey(item => item.QuestionId).OnDelete(DeleteBehavior.Cascade);
        });
        modelBuilder.Entity<QuizAttempt>(entity =>
        {
            entity.ToTable("quiz_attempts");
            entity.HasOne<Quiz>().WithMany().HasForeignKey(item => item.QuizId).OnDelete(DeleteBehavior.Restrict);
        });
        modelBuilder.Entity<QuizAttemptQuestion>(entity =>
        {
            entity.ToTable("quiz_attempt_questions");
            entity.HasOne<QuizAttempt>().WithMany().HasForeignKey(item => item.AttemptId).OnDelete(DeleteBehavior.Cascade);
        });
        modelBuilder.Entity<QuizAttemptOption>(entity =>
        {
            entity.ToTable("quiz_attempt_options");
            entity.HasOne<QuizAttemptQuestion>().WithMany().HasForeignKey(item => item.AttemptQuestionId).OnDelete(DeleteBehavior.Cascade);
        });
        modelBuilder.Entity<QuizAttemptResponse>(entity =>
        {
            entity.ToTable("quiz_attempt_responses");
            entity.HasKey(item => item.AttemptQuestionId);
            entity.HasOne<QuizAttemptQuestion>().WithMany().HasForeignKey(item => item.AttemptQuestionId).OnDelete(DeleteBehavior.Cascade);
        });
        modelBuilder.Entity<QuizResponseChoice>(entity =>
        {
            entity.ToTable("quiz_response_choices");
            entity.HasKey(item => new { item.AttemptQuestionId, item.AttemptOptionId });
        });
        modelBuilder.Entity<QuizQuestionScore>(entity =>
        {
            entity.ToTable("quiz_question_scores");
            entity.HasKey(item => item.AttemptQuestionId);
            entity.Property(item => item.Points).HasPrecision(6, 2);
            entity.HasOne<QuizAttemptQuestion>().WithMany().HasForeignKey(item => item.AttemptQuestionId).OnDelete(DeleteBehavior.Cascade);
        });
        modelBuilder.Entity<AttendanceRecord>(entity =>
        {
            entity.ToTable("attendance_records");
            entity.HasOne<Lesson>().WithMany().HasForeignKey(item => item.LessonId).OnDelete(DeleteBehavior.Restrict);
        });
        modelBuilder.Entity<AttendanceEntry>(entity =>
        {
            entity.ToTable("attendance_entries");
            entity.HasKey(item => new { item.RecordId, item.StudentId });
            entity.HasOne<AttendanceRecord>().WithMany().HasForeignKey(item => item.RecordId).OnDelete(DeleteBehavior.Cascade);
        });
        modelBuilder.Entity<TeacherAnnouncement>().ToTable("teacher_announcements");
        modelBuilder.Entity<MeetingInvitation>(entity =>
        {
            entity.HasOne<Meeting>().WithMany().HasForeignKey(item => item.MeetingId).OnDelete(DeleteBehavior.Cascade);
        });
        modelBuilder.Entity<MeetingParticipant>(entity =>
        {
            entity.HasOne<Meeting>().WithMany().HasForeignKey(item => item.MeetingId).OnDelete(DeleteBehavior.Cascade);
        });
        modelBuilder.Entity<MeetingPresence>(entity =>
        {
            entity.HasOne<MeetingParticipant>().WithMany().HasForeignKey(item => item.ParticipantId).OnDelete(DeleteBehavior.Cascade);
        });
        modelBuilder.Entity<MeetingJoinRequest>(entity =>
        {
            entity.HasOne<Meeting>().WithMany().HasForeignKey(item => item.MeetingId).OnDelete(DeleteBehavior.Cascade);
        });
    }
}
