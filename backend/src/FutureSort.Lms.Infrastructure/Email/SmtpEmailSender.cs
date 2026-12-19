using System.Net;
using FutureSort.Lms.Application.Auth;
using MailKit;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.Options;
using MimeKit;

namespace FutureSort.Lms.Infrastructure.Email;

public sealed class SmtpOptions
{
    public string Host { get; set; } = "";
    public int Port { get; set; } = 587;
    public string Username { get; set; } = "";
    public string Password { get; set; } = "";
    public string FromAddress { get; set; } = "";
    public string FromName { get; set; } = "FutureSort LMS";
    public bool UseStartTls { get; set; } = true;
}

public sealed class SmtpEmailSender : IEmailSender
{
    private readonly IOptions<SmtpOptions> _options;

    public SmtpEmailSender(IOptions<SmtpOptions> options) => _options = options;

    public bool IsConfigured
    {
        get
        {
            var smtp = _options.Value;
            return !string.IsNullOrWhiteSpace(smtp.Host) && !string.IsNullOrWhiteSpace(smtp.FromAddress);
        }
    }

    public async Task SendPasswordResetAsync(string toEmail, string toName, string resetUrl, TimeSpan lifetime, CancellationToken cancellationToken)
    {
        var smtp = _options.Value;
        if (!IsConfigured) throw new InvalidOperationException("SMTP is not configured.");
        var minutes = (int)lifetime.TotalMinutes;
        var message = new MimeMessage();
        message.From.Add(new MailboxAddress(smtp.FromName, smtp.FromAddress));
        message.To.Add(new MailboxAddress(toName, toEmail));
        message.Subject = "Reset your FutureSort password";
        var encodedUrl = WebUtility.HtmlEncode(resetUrl);
        message.Body = new BodyBuilder
        {
            TextBody = $"Reset your FutureSort password by opening this link:\n{resetUrl}\n\nThe link expires in {minutes} minutes and works once. If you did not ask for this, ignore this email.",
            HtmlBody = $"<p>Reset your FutureSort password.</p><p><a href=\"{encodedUrl}\">Choose a new password</a></p><p>The link expires in {minutes} minutes and works once. If you did not ask for this, ignore this email.</p>"
        }.ToMessageBody();

        using var client = new SmtpClient { Timeout = 15000 };
        var socket = smtp.UseStartTls ? SecureSocketOptions.StartTls : SecureSocketOptions.SslOnConnect;
        await client.ConnectAsync(smtp.Host, smtp.Port, socket, cancellationToken);
        if (!string.IsNullOrWhiteSpace(smtp.Username))
            await client.AuthenticateAsync(smtp.Username, smtp.Password, cancellationToken);
        await client.SendAsync(new SendRequest(message), cancellationToken);
        await client.DisconnectAsync(true, cancellationToken);
    }
}
