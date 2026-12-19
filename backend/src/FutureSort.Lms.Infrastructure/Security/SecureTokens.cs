using System.Security.Cryptography;
using System.Text;
using FutureSort.Lms.Application.Auth;

namespace FutureSort.Lms.Infrastructure.Security;

public sealed class SecureTokens : ISecureTokens
{
    public string Create() => Base64Url(RandomNumberGenerator.GetBytes(32));

    public string Hash(string token)
    {
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(token));
        return Convert.ToHexString(hash).ToLowerInvariant();
    }

    private static string Base64Url(byte[] bytes) =>
        Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');
}
