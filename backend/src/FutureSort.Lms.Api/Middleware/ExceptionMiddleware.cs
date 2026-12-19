using System.Text.Json;
using FutureSort.Lms.Application.Auth;

namespace FutureSort.Lms.Api.Middleware;

public sealed class ExceptionMiddleware
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private readonly RequestDelegate _next;
    private readonly ILogger<ExceptionMiddleware> _logger;

    public ExceptionMiddleware(RequestDelegate next, ILogger<ExceptionMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task Invoke(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (AppException exception)
        {
            await Write(context, exception.Status, exception.Message, exception.Fields);
        }
        catch (Exception exception)
        {
            _logger.LogError(exception, "Request failed.");
            await Write(context, StatusCodes.Status500InternalServerError, "Something went wrong. Try again.", null);
        }
    }

    private static Task Write(HttpContext context, int status, string message, IReadOnlyDictionary<string, string>? fields)
    {
        context.Response.StatusCode = status;
        context.Response.ContentType = "application/json";
        object body = fields is null ? new { message } : new { message, fields };
        return context.Response.WriteAsync(JsonSerializer.Serialize(body, Json));
    }
}
