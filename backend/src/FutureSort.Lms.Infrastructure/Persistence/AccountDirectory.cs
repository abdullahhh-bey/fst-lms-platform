using FutureSort.Lms.Application.Auth;
using FutureSort.Lms.Domain.Accounts;
using Microsoft.EntityFrameworkCore;

namespace FutureSort.Lms.Infrastructure.Persistence;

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
}
