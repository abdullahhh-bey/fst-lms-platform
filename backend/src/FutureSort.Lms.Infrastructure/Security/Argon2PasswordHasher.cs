using System.Security.Cryptography;
using System.Text;
using FutureSort.Lms.Application.Auth;
using Konscious.Security.Cryptography;

namespace FutureSort.Lms.Infrastructure.Security;

public sealed class Argon2PasswordHasher : IPasswordHasher
{
    private const int MemoryKb = 19456;
    private const int Iterations = 2;
    private const int Lanes = 1;
    private const int HashLength = 32;
    private const int SaltLength = 16;

    public Argon2PasswordHasher()
    {
        UnusableHash = HashAsync(Convert.ToHexString(RandomNumberGenerator.GetBytes(32)), CancellationToken.None).GetAwaiter().GetResult();
    }

    public string UnusableHash { get; }

    public async Task<string> HashAsync(string password, CancellationToken cancellationToken)
    {
        var salt = RandomNumberGenerator.GetBytes(SaltLength);
        var hash = await DeriveAsync(password, salt, MemoryKb, Iterations, Lanes, cancellationToken);
        return $"$argon2id$v=19$m={MemoryKb},t={Iterations},p={Lanes}${Convert.ToBase64String(salt)}${Convert.ToBase64String(hash)}";
    }

    public async Task<bool> VerifyAsync(string password, string encodedHash, CancellationToken cancellationToken)
    {
        if (!TryParse(encodedHash, out var memory, out var iterations, out var lanes, out var salt, out var expected))
            return false;
        var actual = await DeriveAsync(password, salt, memory, iterations, lanes, cancellationToken);
        return CryptographicOperations.FixedTimeEquals(actual, expected);
    }

    private static async Task<byte[]> DeriveAsync(string password, byte[] salt, int memory, int iterations, int lanes, CancellationToken cancellationToken)
    {
        using var argon2 = new Argon2id(Encoding.UTF8.GetBytes(password))
        {
            Salt = salt,
            MemorySize = memory,
            Iterations = iterations,
            DegreeOfParallelism = lanes
        };
        cancellationToken.ThrowIfCancellationRequested();
        return await argon2.GetBytesAsync(HashLength);
    }

    private static bool TryParse(string encoded, out int memory, out int iterations, out int lanes, out byte[] salt, out byte[] hash)
    {
        memory = iterations = lanes = 0;
        salt = Array.Empty<byte>();
        hash = Array.Empty<byte>();
        var parts = encoded.Split('$', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length != 5 || parts[0] != "argon2id") return false;
        foreach (var item in parts[2].Split(','))
        {
            var pair = item.Split('=', 2);
            if (pair.Length != 2 || !int.TryParse(pair[1], out var number)) return false;
            switch (pair[0])
            {
                case "m": memory = number; break;
                case "t": iterations = number; break;
                case "p": lanes = number; break;
            }
        }
        if (memory is < 8192 or > 131072 || iterations is < 1 or > 4 || lanes != 1) return false;
        try
        {
            salt = Convert.FromBase64String(parts[3]);
            hash = Convert.FromBase64String(parts[4]);
        }
        catch (FormatException)
        {
            return false;
        }
        return salt.Length == SaltLength && hash.Length == HashLength;
    }
}
