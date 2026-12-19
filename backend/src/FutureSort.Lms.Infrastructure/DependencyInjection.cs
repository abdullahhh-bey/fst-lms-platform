using FutureSort.Lms.Application.Auth;
using FutureSort.Lms.Infrastructure.Email;
using FutureSort.Lms.Infrastructure.Persistence;
using FutureSort.Lms.Infrastructure.Security;
using FutureSort.Lms.Infrastructure.Seeding;
using FutureSort.Lms.Infrastructure.Time;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace FutureSort.Lms.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddLmsInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = DatabaseUrl.ToConnectionString(Environment.GetEnvironmentVariable("DATABASE_URL"));
        services.AddDbContext<LmsDbContext>(options =>
            options.UseNpgsql(connectionString).UseSnakeCaseNamingConvention());
        services.AddMemoryCache();
        services.Configure<AuthOptions>(configuration.GetSection("Auth"));
        services.Configure<SmtpOptions>(configuration.GetSection("Smtp"));
        services.PostConfigure<AuthOptions>(options =>
        {
            var publicUrl = Environment.GetEnvironmentVariable("APP_PUBLIC_URL");
            if (!string.IsNullOrWhiteSpace(publicUrl)) options.FrontendBaseUrl = publicUrl;
        });
        services.PostConfigure<SmtpOptions>(options =>
        {
            options.Host = First(Environment.GetEnvironmentVariable("SMTP_HOST"), options.Host);
            options.Username = First(Environment.GetEnvironmentVariable("SMTP_USERNAME"), options.Username);
            options.Password = First(Environment.GetEnvironmentVariable("SMTP_PASSWORD"), options.Password);
            options.FromAddress = First(Environment.GetEnvironmentVariable("SMTP_FROM"), options.FromAddress);
            options.FromName = First(Environment.GetEnvironmentVariable("SMTP_FROM_NAME"), options.FromName);
            if (int.TryParse(Environment.GetEnvironmentVariable("SMTP_PORT"), out var port)) options.Port = port;
        });
        services.AddSingleton<IPasswordHasher, Argon2PasswordHasher>();
        services.AddSingleton<ISecureTokens, SecureTokens>();
        services.AddSingleton<IClock, SystemClock>();
        services.AddSingleton<ILoginGuard, MemoryLoginGuard>();
        services.AddSingleton<IEmailSender, SmtpEmailSender>();
        services.AddScoped<IAccountDirectory, AccountDirectory>();
        services.AddScoped<AuthService>();
        services.AddScoped<AdminBootstrap>();
        return services;
    }

    private static string First(string? preferred, string fallback) =>
        string.IsNullOrWhiteSpace(preferred) ? fallback : preferred.Trim();
}
