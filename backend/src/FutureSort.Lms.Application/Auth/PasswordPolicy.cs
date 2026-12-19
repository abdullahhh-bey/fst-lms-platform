namespace FutureSort.Lms.Application.Auth;

public static class PasswordPolicy
{
    public const string Requirement = "Use 8 to 128 characters with an uppercase letter, a lowercase letter, and a number.";

    public static Dictionary<string, string> Validate(string? password, string field)
    {
        var errors = new Dictionary<string, string>();
        var value = password ?? "";
        var mixed = value.Any(char.IsUpper) && value.Any(char.IsLower) && value.Any(char.IsDigit);
        if (value.Length < 8 || value.Length > 128 || !mixed)
            errors[field] = Requirement;
        return errors;
    }
}
