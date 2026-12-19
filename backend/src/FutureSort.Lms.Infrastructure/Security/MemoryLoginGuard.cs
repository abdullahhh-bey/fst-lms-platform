using FutureSort.Lms.Application.Auth;
using Microsoft.Extensions.Caching.Memory;

namespace FutureSort.Lms.Infrastructure.Security;

public sealed class MemoryLoginGuard : ILoginGuard
{
    private const int FailureLimit = 8;
    private static readonly TimeSpan Window = TimeSpan.FromMinutes(15);
    private readonly IMemoryCache _cache;

    public MemoryLoginGuard(IMemoryCache cache) => _cache = cache;

    public bool IsLocked(string email)
    {
        var state = _cache.Get<State>(Key(email));
        return state?.LockedUntil > DateTimeOffset.UtcNow;
    }

    public void RecordFailure(string email)
    {
        var state = _cache.Get<State>(Key(email)) ?? new State();
        if (state.LockedUntil > DateTimeOffset.UtcNow) return;
        state.Failures++;
        if (state.Failures >= FailureLimit) state.LockedUntil = DateTimeOffset.UtcNow.Add(Window);
        _cache.Set(Key(email), state, Window);
    }

    public void RecordSuccess(string email) => _cache.Remove(Key(email));

    private static string Key(string email) => "login:" + email;

    private sealed class State
    {
        public int Failures { get; set; }
        public DateTimeOffset? LockedUntil { get; set; }
    }
}
