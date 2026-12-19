namespace Application.Auth;

public sealed class AccountAdminService
{
    private static readonly HashSet<string> StudentStatuses = new(StringComparer.Ordinal)
    {
        "Active", "Pending Fee", "Pending Verification", "On Leave", "Graduated"
    };

    private static readonly HashSet<string> EmploymentTypes = new(StringComparer.Ordinal)
    {
        "Full-time", "Visiting"
    };

    private readonly AuthService _auth;
    private readonly IAccountDirectory _accounts;
    private readonly IPasswordHasher _passwords;

    public AccountAdminService(AuthService auth, IAccountDirectory accounts, IPasswordHasher passwords)
    {
        _auth = auth;
        _accounts = accounts;
        _passwords = passwords;
    }

    public async Task<CreatedAccount> CreateTeacherAsync(string? rawToken, CreateTeacherAccount input, CancellationToken cancellationToken)
    {
        var admin = await RequireAdminAsync(rawToken, cancellationToken);
        var errors = new Dictionary<string, string>();
        var name = RequireName(input.Name, errors);
        var email = RequireEmail(input.Email, errors);
        RequirePassword(input.Password, input.ConfirmPassword, errors);
        var jobTitle = OptionalText(input.JobTitle, 100, "jobTitle", "Role must be 100 characters or fewer.", errors);
        var specialty = OptionalText(input.Specialty, 120, "specialty", "Specialization must be 120 characters or fewer.", errors);
        var employmentType = string.IsNullOrWhiteSpace(input.EmploymentType) ? "Full-time" : input.EmploymentType.Trim();
        if (!EmploymentTypes.Contains(employmentType))
            errors["employmentType"] = "Choose Full-time or Visiting.";
        if (errors.Count == 0 && await _accounts.EmailTakenAsync(email, cancellationToken))
            errors["email"] = "This email is already used.";
        if (errors.Count > 0) throw new AppException(422, "Check the teacher details and try again.", errors);

        var hash = await _passwords.HashAsync(input.Password!, cancellationToken);
        var created = await _accounts.CreateTeacherAccountAsync(email, hash, name, jobTitle, specialty, employmentType, cancellationToken);
        await _accounts.WriteActivityAsync(admin.Id, "Teacher account created", cancellationToken);
        return created;
    }

    public async Task<CreatedAccount> CreateStudentAsync(string? rawToken, CreateStudentAccount input, CancellationToken cancellationToken)
    {
        var admin = await RequireAdminAsync(rawToken, cancellationToken);
        var errors = new Dictionary<string, string>();
        var name = RequireName(input.Name, errors);
        var email = RequireEmail(input.Email, errors);
        RequirePassword(input.Password, input.ConfirmPassword, errors);
        var track = OptionalText(input.Track, 120, "track", "Learning track must be 120 characters or fewer.", errors);
        var status = string.IsNullOrWhiteSpace(input.Status) ? "Active" : input.Status.Trim();
        if (!StudentStatuses.Contains(status))
            errors["status"] = "Choose a valid student status.";
        if (errors.Count == 0 && await _accounts.EmailTakenAsync(email, cancellationToken))
            errors["email"] = "This email is already used.";
        if (errors.Count > 0) throw new AppException(422, "Check the student details and try again.", errors);

        var hash = await _passwords.HashAsync(input.Password!, cancellationToken);
        var created = await _accounts.CreateStudentAccountAsync(email, hash, name, track, status, cancellationToken);
        await _accounts.WriteActivityAsync(admin.Id, "Student account created", cancellationToken);
        return created;
    }

    private async Task<CurrentUser> RequireAdminAsync(string? rawToken, CancellationToken cancellationToken)
    {
        var user = await _auth.CurrentAsync(rawToken, cancellationToken);
        if (user.Role != "admin") throw new AppException(403, "Only the administrator can create accounts.");
        return user;
    }

    private static string RequireName(string? name, Dictionary<string, string> errors)
    {
        var value = (name ?? "").Trim();
        if (value.Length is < 1 or > 120) errors["name"] = "Enter a name of 1 to 120 characters.";
        return value;
    }

    private static string RequireEmail(string? email, Dictionary<string, string> errors)
    {
        var value = (email ?? "").Trim().ToLowerInvariant();
        if (!IsEmail(value)) errors["email"] = "Enter a valid email address.";
        return value;
    }

    private static void RequirePassword(string? password, string? confirm, Dictionary<string, string> errors)
    {
        foreach (var pair in PasswordPolicy.Validate(password, "password")) errors[pair.Key] = pair.Value;
        if (password != confirm) errors["confirmPassword"] = "The two passwords do not match.";
    }

    private static string? OptionalText(string? value, int max, string field, string message, Dictionary<string, string> errors)
    {
        var text = (value ?? "").Trim();
        if (text.Length == 0) return null;
        if (text.Length > max) errors[field] = message;
        return text;
    }

    private static bool IsEmail(string email) =>
        email.Length is > 3 and <= 254 && email.Contains('@') && !email.Contains(' ') && email.Split('@') is [var local, var host] && local.Length > 0 && host.Contains('.');
}
