using FutureSort.Lms.Domain.Accounts;
using Microsoft.EntityFrameworkCore;

namespace FutureSort.Lms.Infrastructure.Persistence;

public sealed class LmsDbContext : DbContext
{
    public LmsDbContext(DbContextOptions<LmsDbContext> options) : base(options) { }

    public DbSet<Account> Accounts => Set<Account>();
    public DbSet<Student> Students => Set<Student>();
    public DbSet<Teacher> Teachers => Set<Teacher>();
    public DbSet<AuthSession> AuthSessions => Set<AuthSession>();
    public DbSet<PasswordResetToken> PasswordResetTokens => Set<PasswordResetToken>();
    public DbSet<ActivityEntry> ActivityLog => Set<ActivityEntry>();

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
    }
}
