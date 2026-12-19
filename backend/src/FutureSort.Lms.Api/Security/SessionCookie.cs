namespace FutureSort.Lms.Api.Security;

public static class SessionCookie
{
    public const string Name = "fst_session";

    public static CookieOptions Options(bool secure, DateTimeOffset? expires = null) => new()
    {
        HttpOnly = true,
        Secure = secure,
        SameSite = SameSiteMode.Lax,
        Path = "/",
        IsEssential = true,
        Expires = expires
    };
}
