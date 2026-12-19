namespace FutureSort.Lms.Application.Auth;

public sealed class AuthOptions
{
    public string FrontendBaseUrl { get; set; } = "http://127.0.0.1:5173";
    public int SessionHours { get; set; } = 8;
    public int ResetTokenMinutes { get; set; } = 30;
}
