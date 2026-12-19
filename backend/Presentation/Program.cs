using System.Threading.RateLimiting;
using Infrastructure;
using Infrastructure.Configuration;
using Data;
using Presentation.Middleware;
using Application.Auth;
using Microsoft.AspNetCore.RateLimiting;

EnvFile.Load(Directory.GetCurrentDirectory());

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddControllers();
builder.Services.AddLmsInfrastructure(builder.Configuration);
builder.Services.AddCors(options => options.AddPolicy("frontend", policy => policy
    .WithOrigins("http://127.0.0.1:5173", "http://localhost:5173")
    .AllowAnyHeader()
    .WithMethods("GET", "POST", "PUT", "PATCH", "DELETE")
    .AllowCredentials()));
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, cancellationToken) =>
    {
        context.HttpContext.Response.ContentType = "application/json";
        await context.HttpContext.Response.WriteAsJsonAsync(
            new { message = "Too many attempts. Wait a moment and try again." }, cancellationToken);
    };
    options.AddPolicy("login", httpContext => FixedWindow(httpContext, 20, TimeSpan.FromMinutes(1)));
    options.AddPolicy("forgot", httpContext => FixedWindow(httpContext, 5, TimeSpan.FromMinutes(15)));
    options.AddPolicy("admin", httpContext => FixedWindow(httpContext, 180, TimeSpan.FromMinutes(1)));
    options.AddPolicy("teacher", httpContext => FixedWindow(httpContext, 240, TimeSpan.FromMinutes(1)));
});
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = 12_000_000);

var app = builder.Build();
app.UseMiddleware<ExceptionMiddleware>();
app.Use(async (context, next) =>
{
    context.Response.Headers["X-Content-Type-Options"] = "nosniff";
    context.Response.Headers["Referrer-Policy"] = "no-referrer";
    context.Response.Headers["X-Frame-Options"] = "DENY";
    context.Response.Headers.CacheControl = "no-store";
    await next();
});
if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
    app.UseHttpsRedirection();
}
app.UseCors("frontend");
app.UseRateLimiter();
app.MapControllers();

await using (var scope = app.Services.CreateAsyncScope())
{
    var db = scope.ServiceProvider.GetRequiredService<LmsDbContext>();
    await SchemaPatch.ApplyAsync(db);
    await scope.ServiceProvider.GetRequiredService<AdminBootstrap>().EnsureAsync(CancellationToken.None);
}

var email = app.Services.GetRequiredService<IEmailSender>();
app.Logger.LogInformation("Password reset email is {State}.", email.IsConfigured ? "configured" : "not configured");
app.Run();

static RateLimitPartition<string> FixedWindow(HttpContext httpContext, int permit, TimeSpan window)
{
    var key = httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
    return RateLimitPartition.GetFixedWindowLimiter(key, _ => new FixedWindowRateLimiterOptions
    {
        PermitLimit = permit,
        Window = window,
        QueueLimit = 0
    });
}
