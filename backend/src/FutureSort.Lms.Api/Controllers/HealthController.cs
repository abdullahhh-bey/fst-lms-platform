using FutureSort.Lms.Infrastructure.Persistence;
using Microsoft.AspNetCore.Mvc;

namespace FutureSort.Lms.Api.Controllers;

[ApiController]
[Route("api/health")]
public sealed class HealthController : ControllerBase
{
    private readonly LmsDbContext _db;

    public HealthController(LmsDbContext db) => _db = db;

    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken cancellationToken)
    {
        var connected = await _db.CanReachDatabaseAsync(cancellationToken);
        return connected ? Ok(new { database = "ok" }) : StatusCode(StatusCodes.Status503ServiceUnavailable, new { database = "unavailable" });
    }
}
