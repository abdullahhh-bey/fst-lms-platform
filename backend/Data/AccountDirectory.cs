using Application.Auth;
using Data.Accounts;
using Microsoft.EntityFrameworkCore;

namespace Data;

public sealed class AccountDirectory : IAccountDirectory
{
    private readonly LmsDbContext _db;

    public AccountDirectory(LmsDbContext db) => _db = db;

    public Task<AccountRecord?> FindByEmailAsync(string email, CancellationToken cancellationToken) =>
        _db.Accounts.AsNoTracking()
            .Where(account => account.Email.ToLower() == email)
            .Select(account => new AccountRecord(
                account.Id,
                account.Email,
                account.Role,
                account.PasswordHash,
                account.Active,
                account.AdminRole,
                account.Student != null ? account.Student.Name : account.Teacher != null ? account.Teacher.Name : "Admin",
                account.Teacher != null ? account.Teacher.Active : null,
                account.Student != null ? account.Student.Status : null))
            .FirstOrDefaultAsync(cancellationToken);

    public Task<SessionRecord?> FindSessionAsync(string tokenHash, CancellationToken cancellationToken) =>
        _db.AuthSessions.AsNoTracking()
            .Where(session => session.TokenHash == tokenHash)
            .Select(session => new SessionRecord(
                session.Id,
                session.AccountId,
                session.TokenHash,
                session.ExpiresAt,
                session.RevokedAt,
                new AccountRecord(
                    session.Account!.Id,
                    session.Account.Email,
                    session.Account.Role,
                    session.Account.PasswordHash,
                    session.Account.Active,
                    session.Account.AdminRole,
                    session.Account.Student != null ? session.Account.Student.Name : session.Account.Teacher != null ? session.Account.Teacher.Name : "Admin",
                    session.Account.Teacher != null ? session.Account.Teacher.Active : null,
                    session.Account.Student != null ? session.Account.Student.Status : null)))
            .FirstOrDefaultAsync(cancellationToken);

    public async Task CreateSessionAsync(Guid accountId, string tokenHash, DateTimeOffset expiresAt, CancellationToken cancellationToken)
    {
        _db.AuthSessions.Add(new AuthSession
        {
            Id = Guid.NewGuid(),
            AccountId = accountId,
            TokenHash = tokenHash,
            ExpiresAt = expiresAt,
            CreatedAt = DateTimeOffset.UtcNow
        });
        await _db.SaveChangesAsync(cancellationToken);
    }

    public Task RevokeSessionAsync(Guid sessionId, DateTimeOffset revokedAt, CancellationToken cancellationToken) =>
        _db.AuthSessions.Where(session => session.Id == sessionId && session.RevokedAt == null)
            .ExecuteUpdateAsync(setters => setters.SetProperty(session => session.RevokedAt, revokedAt), cancellationToken);

    public async Task IssueResetTokenAsync(Guid accountId, string tokenHash, DateTimeOffset expiresAt, DateTimeOffset now, CancellationToken cancellationToken)
    {
        await using var transaction = await _db.Database.BeginTransactionAsync(cancellationToken);
        var open = await _db.PasswordResetTokens.Where(token => token.AccountId == accountId && token.UsedAt == null).ToListAsync(cancellationToken);
        foreach (var token in open) token.UsedAt = now;
        _db.PasswordResetTokens.Add(new PasswordResetToken
        {
            Id = Guid.NewGuid(),
            AccountId = accountId,
            TokenHash = tokenHash,
            ExpiresAt = expiresAt,
            CreatedAt = now
        });
        await _db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
    }

    public Task VoidResetTokenAsync(string tokenHash, DateTimeOffset now, CancellationToken cancellationToken) =>
        _db.PasswordResetTokens.Where(token => token.TokenHash == tokenHash && token.UsedAt == null)
            .ExecuteUpdateAsync(setters => setters.SetProperty(token => token.UsedAt, now), cancellationToken);

    public Task<ResetTokenRecord?> FindResetTokenAsync(string tokenHash, CancellationToken cancellationToken) =>
        _db.PasswordResetTokens.AsNoTracking()
            .Where(token => token.TokenHash == tokenHash)
            .Select(token => new ResetTokenRecord(
                token.Id,
                token.AccountId,
                token.ExpiresAt,
                token.UsedAt,
                token.Account!.Role,
                token.Account.Active,
                token.Account.Email,
                token.Account.Student != null ? token.Account.Student.Name : token.Account.Email))
            .FirstOrDefaultAsync(cancellationToken);

    public async Task CompleteResetAsync(Guid tokenId, Guid accountId, string passwordHash, DateTimeOffset now, CancellationToken cancellationToken)
    {
        await using var transaction = await _db.Database.BeginTransactionAsync(cancellationToken);
        var marked = await _db.PasswordResetTokens
            .Where(token => token.Id == tokenId && token.UsedAt == null && token.ExpiresAt > now)
            .ExecuteUpdateAsync(setters => setters.SetProperty(token => token.UsedAt, now), cancellationToken);
        if (marked != 1) throw new AppException(400, "This reset link is invalid or has expired.");
        await _db.Accounts.Where(account => account.Id == accountId)
            .ExecuteUpdateAsync(setters => setters.SetProperty(account => account.PasswordHash, passwordHash), cancellationToken);
        await _db.AuthSessions.Where(session => session.AccountId == accountId && session.RevokedAt == null)
            .ExecuteUpdateAsync(setters => setters.SetProperty(session => session.RevokedAt, now), cancellationToken);
        await transaction.CommitAsync(cancellationToken);
    }

    public async Task ChangePasswordAsync(Guid accountId, string keepTokenHash, string passwordHash, DateTimeOffset now, CancellationToken cancellationToken)
    {
        await using var transaction = await _db.Database.BeginTransactionAsync(cancellationToken);
        await _db.Accounts.Where(account => account.Id == accountId)
            .ExecuteUpdateAsync(setters => setters.SetProperty(account => account.PasswordHash, passwordHash), cancellationToken);
        await _db.AuthSessions.Where(session => session.AccountId == accountId && session.RevokedAt == null && session.TokenHash != keepTokenHash)
            .ExecuteUpdateAsync(setters => setters.SetProperty(session => session.RevokedAt, now), cancellationToken);
        await transaction.CommitAsync(cancellationToken);
    }

    public Task<bool> EmailTakenAsync(string email, CancellationToken cancellationToken) =>
        _db.Accounts.AnyAsync(account => account.Email.ToLower() == email, cancellationToken);

    public Task<TeacherAccountRef?> FindTeacherAccountAsync(Guid teacherId, CancellationToken cancellationToken) =>
        _db.Teachers.AsNoTracking()
            .Where(teacher => teacher.Id == teacherId)
            .Select(teacher => new TeacherAccountRef(teacher.Id, teacher.AccountId, teacher.Name))
            .FirstOrDefaultAsync(cancellationToken);

    public async Task<CreatedAccount> CreateTeacherAccountAsync(
        string email,
        string passwordHash,
        string name,
        string? jobTitle,
        string? specialty,
        string employmentType,
        CancellationToken cancellationToken)
    {
        var now = DateTimeOffset.UtcNow;
        await using var transaction = await _db.Database.BeginTransactionAsync(cancellationToken);
        if (await EmailTakenAsync(email, cancellationToken))
            throw new AppException(409, "This email is already used.", new Dictionary<string, string> { ["email"] = "This email is already used." });

        var account = NewAccount(email, "teacher", passwordHash, now);
        var teacher = new Teacher
        {
            Id = Guid.NewGuid(),
            AccountId = account.Id,
            FacultyCode = await NextFacultyCodeAsync(cancellationToken),
            Name = name,
            JobTitle = jobTitle,
            Specialty = specialty,
            EmploymentType = employmentType,
            Active = true,
            CreatedAt = now,
            UpdatedAt = now
        };
        _db.Accounts.Add(account);
        _db.Teachers.Add(teacher);
        await SaveNewAccountAsync(account.Id, cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return new CreatedAccount(account.Id, teacher.Name, account.Email, "teacher", teacher.FacultyCode ?? "");
    }

    public async Task<CreatedAccount> CreateStudentAccountAsync(
        string email,
        string passwordHash,
        string name,
        string? track,
        string status,
        CancellationToken cancellationToken)
    {
        var now = DateTimeOffset.UtcNow;
        await using var transaction = await _db.Database.BeginTransactionAsync(cancellationToken);
        if (await EmailTakenAsync(email, cancellationToken))
            throw new AppException(409, "This email is already used.", new Dictionary<string, string> { ["email"] = "This email is already used." });

        var account = NewAccount(email, "student", passwordHash, now);
        var student = new Student
        {
            Id = Guid.NewGuid(),
            AccountId = account.Id,
            StudentCode = await NextStudentCodeAsync(cancellationToken),
            Name = name,
            Status = status,
            Track = track,
            AttendancePercent = 100,
            JoinedOn = DateOnly.FromDateTime(now.UtcDateTime),
            CreatedAt = now,
            UpdatedAt = now
        };
        _db.Accounts.Add(account);
        _db.Students.Add(student);
        await SaveNewAccountAsync(account.Id, cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return new CreatedAccount(account.Id, student.Name, account.Email, "student", student.StudentCode);
    }

    public async Task WriteActivityAsync(Guid? actorAccountId, string action, CancellationToken cancellationToken)
    {
        try
        {
            _db.ActivityLog.Add(new ActivityEntry
            {
                Id = Guid.NewGuid(),
                OccurredAt = DateTimeOffset.UtcNow,
                ActorAccountId = actorAccountId,
                Action = action
            });
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch
        {
            _db.ChangeTracker.Clear();
        }
    }

    private static Account NewAccount(string email, string role, string passwordHash, DateTimeOffset now) => new()
    {
        Id = Guid.NewGuid(),
        Email = email,
        Role = role,
        PasswordHash = passwordHash,
        Active = true,
        CreatedAt = now,
        UpdatedAt = now
    };

    private async Task SaveNewAccountAsync(Guid accountId, CancellationToken cancellationToken)
    {
        try
        {
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            throw new AppException(409, "This email is already used.", new Dictionary<string, string> { ["email"] = "This email is already used." });
        }

        try
        {
            await _db.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT INTO notification_preferences (account_id)
                VALUES ({accountId})
                ON CONFLICT (account_id) DO NOTHING
                """, cancellationToken);
        }
        catch
        {
            // Preferences are optional. The account can still sign in without them.
        }
    }

    private async Task<string> NextFacultyCodeAsync(CancellationToken cancellationToken)
    {
        var codes = await _db.Teachers.Select(teacher => teacher.FacultyCode).ToListAsync(cancellationToken);
        var next = codes.Select(code => int.TryParse((code ?? "").Replace("FAC-", "", StringComparison.OrdinalIgnoreCase).TrimStart('#'), out var number) ? number : 0).DefaultIfEmpty(103).Max() + 1;
        return $"FAC-{next:0000}";
    }

    private async Task<string> NextStudentCodeAsync(CancellationToken cancellationToken)
    {
        var year = DateTime.UtcNow.Year;
        var prefix = $"FS-{year}-";
        var codes = await _db.Students.Where(student => student.StudentCode.StartsWith(prefix)).Select(student => student.StudentCode).ToListAsync(cancellationToken);
        var next = codes.Select(code => int.TryParse(code[prefix.Length..], out var number) ? number : 0).DefaultIfEmpty(0).Max() + 1;
        return $"{prefix}{next:000}";
    }
}
