using System.Threading.Channels;
using Application.Auth;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Infrastructure.Email;

public sealed class WelcomeMailQueue : IWelcomeMailQueue
{
    private readonly Channel<WelcomeMailJob> _channel = Channel.CreateUnbounded<WelcomeMailJob>();

    public ChannelReader<WelcomeMailJob> Reader => _channel.Reader;

    public async Task SendAndWaitAsync(WelcomeMail mail, CancellationToken cancellationToken)
    {
        var job = new WelcomeMailJob(mail, new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously));
        await _channel.Writer.WriteAsync(job, cancellationToken);
        await job.Done.Task.WaitAsync(cancellationToken);
    }

    public sealed record WelcomeMailJob(WelcomeMail Mail, TaskCompletionSource Done);
}

public sealed class WelcomeMailWorker : BackgroundService
{
    private readonly WelcomeMailQueue _queue;
    private readonly IServiceScopeFactory _scopes;
    private readonly ILogger<WelcomeMailWorker> _logger;

    public WelcomeMailWorker(WelcomeMailQueue queue, IServiceScopeFactory scopes, ILogger<WelcomeMailWorker> logger)
    {
        _queue = queue;
        _scopes = scopes;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var job in _queue.Reader.ReadAllAsync(stoppingToken))
        {
            Exception? last = null;
            for (var attempt = 1; attempt <= 3; attempt++)
            {
                try
                {
                    await using var scope = _scopes.CreateAsyncScope();
                    var email = scope.ServiceProvider.GetRequiredService<IEmailSender>();
                    await email.SendWelcomeAsync(job.Mail.ToEmail, job.Mail.ToName, job.Mail.Password, job.Mail.PortalUrl, job.Mail.Role, stoppingToken);
                    last = null;
                    break;
                }
                catch (Exception ex) when (attempt < 3)
                {
                    last = ex;
                    _logger.LogWarning(ex, "Welcome email attempt {Attempt} failed.", attempt);
                    await Task.Delay(TimeSpan.FromSeconds(attempt), stoppingToken);
                }
                catch (Exception ex)
                {
                    last = ex;
                }
            }

            if (last is null) job.Done.TrySetResult();
            else
            {
                _logger.LogError(last, "Welcome email could not be sent after retries.");
                job.Done.TrySetException(last);
            }
        }
    }
}
