using Application.Auth;
using Application.Files;
using Data.Accounts;
using Microsoft.EntityFrameworkCore;

namespace Data;

public sealed partial class TeacherPortalService
{
    private readonly LmsDbContext _db;
    private readonly AuthService _auth;
    private readonly IFileStore _files;

    public TeacherPortalService(LmsDbContext db, AuthService auth, IFileStore files)
    {
        _db = db;
        _auth = auth;
        _files = files;
    }

    public async Task<object> ProfileAsync(string? rawToken, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(rawToken, ct);
        return View(teacher);
    }

    public async Task<Guid> CurrentAccountIdAsync(string? rawToken, CancellationToken ct) =>
        (await RequireTeacherAsync(rawToken, ct)).AccountId;

    public async Task<object> UpdateProfileAsync(string? rawToken, string? name, string? spec, CancellationToken ct)
    {
        var teacher = await RequireTeacherAsync(rawToken, ct);
        var errors = new Dictionary<string, string>();
        var nextName = (name ?? "").Trim();
        var nextSpec = (spec ?? "").Trim();
        if (nextName.Length is < 1 or > 120) errors["name"] = "Enter a name of 1 to 120 characters.";
        if (nextSpec.Length is < 1 or > 120) errors["spec"] = "Enter a specialization of 1 to 120 characters.";
        if (errors.Count > 0) throw new AppException(422, "Check your profile details and try again.", errors);

        teacher.Name = nextName;
        teacher.Specialty = nextSpec;
        teacher.UpdatedAt = DateTimeOffset.UtcNow;
        _db.ActivityLog.Add(new ActivityEntry
        {
            Id = Guid.NewGuid(),
            ActorAccountId = teacher.AccountId,
            Action = "Updated teacher profile",
            OccurredAt = DateTimeOffset.UtcNow
        });
        await _db.SaveChangesAsync(ct);
        return View(teacher);
    }

    private async Task<Teacher> RequireTeacherAsync(string? rawToken, CancellationToken ct)
    {
        var user = await _auth.CurrentAsync(rawToken, ct);
        if (user.Role != "teacher") throw new AppException(403, "Only a teacher can open this profile.");
        var teacher = await _db.Teachers.Include(item => item.Account).FirstOrDefaultAsync(item => item.AccountId == user.Id, ct)
            ?? throw new AppException(404, "Teacher profile not found.");
        if (!teacher.Active || teacher.Account?.Active != true)
            throw new AppException(401, "Email or password is incorrect, or the account is inactive.");
        return teacher;
    }

    private static object View(Teacher teacher) => new
    {
        id = teacher.Id,
        name = teacher.Name,
        email = teacher.Account?.Email ?? "",
        spec = teacher.Specialty ?? "",
        role = teacher.JobTitle ?? "Instructor",
        fid = teacher.FacultyCode ?? "",
        type = teacher.EmploymentType
    };
}
