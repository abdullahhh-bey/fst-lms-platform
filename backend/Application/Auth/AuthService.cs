using Microsoft.Extensions.Options;

namespace Application.Auth;

public sealed class AuthService
{
    private const string InvalidLogin = "Email or password is incorrect, or the account is inactive.";
    private const string InvalidReset = "This reset link is invalid or has expired.";
    private const string MailUnavailable = "Password reset email is not available right now. Try again later.";
    private static readonly HashSet<string> Portals = new(StringComparer.Ordinal) { "student", "teacher", "admin", "staff" };

    private readonly IAccountDirectory _accounts;
    private readonly IPasswordHasher _passwords;
    private readonly ISecureTokens _tokens;
    private readonly ILoginGuard _guard;
    private readonly IEmailSender _email;
    private readonly IClock _clock;
    private readonly AuthOptions _options;

    public AuthService(
        IAccountDirectory accounts,
        IPasswordHasher passwords,
        ISecureTokens tokens,
        ILoginGuard guard,
        IEmailSender email,
        IClock clock,
        IOptions<AuthOptions> options)
    {
        _accounts = accounts;
        _passwords = passwords;
        _tokens = tokens;
        _guard = guard;
        _email = email;
        _clock = clock;
        _options = options.Value;
    }

    public async Task<LoginSuccess> LoginAsync(string? email, string? password, string? portal, CancellationToken cancellationToken)
    {
        var normalized = NormalizeEmail(email);
        var selected = (portal ?? "").Trim().ToLowerInvariant();
        if (normalized.Length == 0 || string.IsNullOrEmpty(password) || !Portals.Contains(selected))
            throw new AppException(401, InvalidLogin);

        var account = await _accounts.FindByEmailAsync(normalized, cancellationToken);
        var hash = account is { PasswordHash.Length: > 0 } ? account.PasswordHash : _passwords.UnusableHash;
        if (_guard.IsLocked(normalized))
        {
            await _passwords.VerifyAsync(password, hash, cancellationToken);
            throw new AppException(401, InvalidLogin);
        }

        var passwordMatches = await _passwords.VerifyAsync(password, hash, cancellationToken);
        if (account is null || !passwordMatches || !CanEnter(account, selected))
        {
            _guard.RecordFailure(normalized);
            await _accounts.WriteActivityAsync(account?.AccountId, "Sign-in rejected", cancellationToken);
            throw new AppException(401, InvalidLogin);
        }

        _guard.RecordSuccess(normalized);
        var now = _clock.UtcNow;
        var hours = Math.Clamp(_options.SessionHours, 1, 24);
        if (account.Role == "admin") hours = Math.Min(hours, 4);
        var expires = now.AddHours(hours);
        var token = _tokens.Create();
        await _accounts.CreateSessionAsync(account.AccountId, _tokens.Hash(token), expires, cancellationToken);
        await _accounts.WriteActivityAsync(account.AccountId, "Signed in", cancellationToken);
        return new LoginSuccess(token, expires, ToUser(account));
    }

    public async Task LogoutAsync(string? rawToken, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(rawToken)) return;
        var session = await _accounts.FindSessionAsync(_tokens.Hash(rawToken), cancellationToken);
        if (session is null || session.RevokedAt is not null) return;
        await _accounts.RevokeSessionAsync(session.SessionId, _clock.UtcNow, cancellationToken);
    }

    public async Task<CurrentUser> CurrentAsync(string? rawToken, CancellationToken cancellationToken)
    {
        var session = await LiveSessionAsync(rawToken, cancellationToken);
        return ToUser(session.Account);
    }

    public async Task ChangePasswordAsync(string? rawToken, string? current, string? next, string? confirm, CancellationToken cancellationToken)
    {
        var session = await LiveSessionAsync(rawToken, cancellationToken);
        var errors = new Dictionary<string, string>();
        if (string.IsNullOrEmpty(current) || !await _passwords.VerifyAsync(current, session.Account.PasswordHash, cancellationToken))
            errors["current"] = "Your current password is not correct.";
        foreach (var pair in PasswordPolicy.Validate(next, "next")) errors[pair.Key] = pair.Value;
        if (!string.IsNullOrEmpty(next) && next == current && !errors.ContainsKey("next"))
            errors["next"] = "Choose a password different from your current one.";
        if (next != confirm) errors["confirm"] = "The two passwords do not match.";
        if (errors.Count > 0) throw new AppException(422, "Check the password and try again.", errors);

        var encoded = await _passwords.HashAsync(next!, cancellationToken);
        await _accounts.ChangePasswordAsync(session.Account.AccountId, session.TokenHash, encoded, _clock.UtcNow, cancellationToken);
        await _accounts.WriteActivityAsync(session.Account.AccountId, "Password changed", cancellationToken);
    }

    public async Task ForgotPasswordAsync(string? email, CancellationToken cancellationToken)
    {
        var normalized = NormalizeEmail(email);
        if (!IsEmail(normalized))
            throw new AppException(422, "Enter the email address you registered with.", new Dictionary<string, string>
            {
                ["email"] = "Enter the email address you registered with."
            });
        if (!_email.IsConfigured)
            throw new AppException(503, MailUnavailable);

        var account = await _accounts.FindByEmailAsync(normalized, cancellationToken);
        if (account is null || account.Role != "student" || !account.Active)
            return;

        var token = _tokens.Create();
        var tokenHash = _tokens.Hash(token);
        var now = _clock.UtcNow;
        var lifetime = TimeSpan.FromMinutes(Math.Clamp(_options.ResetTokenMinutes, 10, 120));
        await _accounts.IssueResetTokenAsync(account.AccountId, tokenHash, now.Add(lifetime), now, cancellationToken);
        var url = $"{_options.FrontendBaseUrl.TrimEnd('/')}/student/reset-password?token={Uri.EscapeDataString(token)}";
        try
        {
            await _email.SendPasswordResetAsync(account.Email, account.DisplayName ?? account.Email, url, lifetime, cancellationToken);
        }
        catch (Exception)
        {
            await _accounts.VoidResetTokenAsync(tokenHash, _clock.UtcNow, cancellationToken);
            await _accounts.WriteActivityAsync(account.AccountId, "Password reset email failed", cancellationToken);
            throw new AppException(503, MailUnavailable);
        }
        await _accounts.WriteActivityAsync(account.AccountId, "Password reset email sent", cancellationToken);
    }

    public async Task EnsureResetTokenAsync(string? rawToken, CancellationToken cancellationToken)
    {
        var record = await OpenResetAsync(rawToken, cancellationToken);
        if (record is null) throw new AppException(400, InvalidReset);
    }

    public async Task ResetPasswordAsync(string? rawToken, string? password, string? confirm, CancellationToken cancellationToken)
    {
        var errors = PasswordPolicy.Validate(password, "password");
        if (password != confirm) errors["confirm"] = "The two passwords do not match.";
        if (errors.Count > 0) throw new AppException(422, "Check the password and try again.", errors);

        var record = await OpenResetAsync(rawToken, cancellationToken);
        if (record is null) throw new AppException(400, InvalidReset);
        var encoded = await _passwords.HashAsync(password!, cancellationToken);
        await _accounts.CompleteResetAsync(record.Id, record.AccountId, encoded, _clock.UtcNow, cancellationToken);
        await _accounts.WriteActivityAsync(record.AccountId, "Password reset completed", cancellationToken);
    }

    private async Task<ResetTokenRecord?> OpenResetAsync(string? rawToken, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(rawToken) || rawToken.Length > 200) return null;
        var record = await _accounts.FindResetTokenAsync(_tokens.Hash(rawToken), cancellationToken);
        if (record is null || record.UsedAt is not null || record.ExpiresAt <= _clock.UtcNow) return null;
        if (record.Role != "student" || !record.Active) return null;
        return record;
    }

    private async Task<SessionRecord> LiveSessionAsync(string? rawToken, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(rawToken)) throw new AppException(401, "Please sign in.");
        var session = await _accounts.FindSessionAsync(_tokens.Hash(rawToken), cancellationToken);
        if (session is null || session.RevokedAt is not null || session.ExpiresAt <= _clock.UtcNow || !CanEnter(session.Account, session.Account.Role))
            throw new AppException(401, "Please sign in.");
        return session;
    }

    private static bool CanEnter(AccountRecord account, string portal)
    {
        if (!account.Active) return false;
        if (portal == "staff")
        {
            if (account.Role == "admin") return !string.IsNullOrWhiteSpace(account.AdminRole);
            if (account.Role == "teacher") return account.TeacherActive == true;
            return false;
        }
        if (!string.Equals(account.Role, portal, StringComparison.Ordinal)) return false;
        return portal switch
        {
            "student" => account.StudentStatus == "Active",
            "teacher" => account.TeacherActive == true,
            "admin" => !string.IsNullOrWhiteSpace(account.AdminRole),
            _ => false
        };
    }

    private static CurrentUser ToUser(AccountRecord account) =>
        new(account.AccountId, string.IsNullOrWhiteSpace(account.DisplayName) ? account.Email : account.DisplayName, account.Email, account.Role);

    private static string NormalizeEmail(string? email) => (email ?? "").Trim().ToLowerInvariant();

    private static bool IsEmail(string email) =>
        email.Length is > 3 and <= 254 && email.Contains('@') && !email.Contains(' ') && email.Split('@') is [var local, var host] && local.Length > 0 && host.Contains('.');
}
