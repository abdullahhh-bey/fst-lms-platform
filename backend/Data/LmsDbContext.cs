using Data.Accounts;
using Data.Admin;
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
    }
}
