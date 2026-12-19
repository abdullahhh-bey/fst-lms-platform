using FutureSort.Lms.Application.Auth;
using FutureSort.Lms.Domain.Accounts;
using FutureSort.Lms.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace FutureSort.Lms.Infrastructure.Seeding;

public sealed class AdminBootstrap
{
    private readonly LmsDbContext _db;
    private readonly IPasswordHasher _passwords;
    private readonly ILogger<AdminBootstrap> _logger;

    public AdminBootstrap(LmsDbContext db, IPasswordHasher passwords, ILogger<AdminBootstrap> logger)
    {
        _db = db;
        _passwords = passwords;
        _logger = logger;
    }

    public Task EnsureAsync(CancellationToken cancellationToken) => EnsureAdministratorAsync(cancellationToken);

    private async Task EnsureAdministratorAsync(CancellationToken cancellationToken)
    {
        if (await _db.Accounts.AnyAsync(account => account.Role == "admin", cancellationToken))
        {
            _logger.LogInformation("Administrator account is present.");
            return;
        }

        var email = (Environment.GetEnvironmentVariable("ADMIN_EMAIL") ?? "").Trim().ToLowerInvariant();
        var password = Environment.GetEnvironmentVariable("ADMIN_PASSWORD") ?? "";
        if (email.Length == 0 || password.Length == 0)
        {
            _logger.LogWarning("No administrator account exists. Set ADMIN_EMAIL and ADMIN_PASSWORD, then restart.");
            return;
        }
        if (!IsEmail(email) || PasswordPolicy.Validate(password, "password").Count > 0)
        {
            _logger.LogWarning("Administrator was not created. ADMIN_EMAIL must be a valid email and ADMIN_PASSWORD must meet the password rules.");
            return;
        }
        if (await _db.Accounts.AnyAsync(account => account.Email.ToLower() == email, cancellationToken))
        {
            _logger.LogWarning("Administrator was not created because that email is already used by another account.");
            return;
        }

        var now = DateTimeOffset.UtcNow;
        _db.Accounts.Add(new Account
        {
            Id = Guid.NewGuid(),
            Email = email,
            Role = "admin",
            PasswordHash = await _passwords.HashAsync(password, cancellationToken),
            Active = true,
            AdminRole = "Super Admin",
            CreatedAt = now,
            UpdatedAt = now
        });
        await _db.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Created the administrator account for {Email}.", email);
    }

    private static bool IsEmail(string email) =>
        email.Length is > 3 and <= 254 && email.Contains('@') && !email.Contains(' ') && email.Split('@') is [var local, var host] && local.Length > 0 && host.Contains('.');
}
