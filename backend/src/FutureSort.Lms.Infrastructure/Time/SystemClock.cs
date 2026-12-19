using FutureSort.Lms.Application.Auth;

namespace FutureSort.Lms.Infrastructure.Time;

public sealed class SystemClock : IClock
{
    public DateTimeOffset UtcNow => DateTimeOffset.UtcNow;
}
