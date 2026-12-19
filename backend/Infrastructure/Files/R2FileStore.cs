using Amazon.Runtime;
using Amazon.S3;
using Amazon.S3.Model;
using Application.Auth;
using Application.Files;

namespace Infrastructure.Files;

public sealed class R2FileStore : IFileStore, IDisposable
{
    private readonly AmazonS3Client? _client;
    private readonly string _bucket;

    public R2FileStore()
    {
        var account = Environment.GetEnvironmentVariable("R2_ACCOUNT_ID")?.Trim() ?? "";
        var access = Environment.GetEnvironmentVariable("R2_ACCESS_KEY_ID")?.Trim() ?? "";
        var secret = Environment.GetEnvironmentVariable("R2_SECRET_ACCESS_KEY")?.Trim() ?? "";
        _bucket = Environment.GetEnvironmentVariable("R2_BUCKET")?.Trim() ?? "";
        if (account.Length == 0 || access.Length == 0 || secret.Length == 0 || _bucket.Length == 0) return;
        _client = new AmazonS3Client(new BasicAWSCredentials(access, secret), new AmazonS3Config
        {
            ServiceURL = $"https://{account}.r2.cloudflarestorage.com",
            ForcePathStyle = true,
            AuthenticationRegion = "auto"
        });
    }

    public bool IsConfigured => _client is not null && _bucket.Length > 0;
    public string Bucket => _bucket;

    public async Task PutAsync(string objectKey, Stream content, string contentType, CancellationToken cancellationToken)
    {
        var client = Require();
        var request = new PutObjectRequest
        {
            BucketName = _bucket,
            Key = objectKey,
            InputStream = content,
            ContentType = contentType,
            DisablePayloadSigning = true,
            AutoCloseStream = false
        };
        try { await client.PutObjectAsync(request, cancellationToken); }
        catch (Exception) { throw new AppException(503, "The file could not be stored. Try again."); }
    }

    public async Task<StoredObject> GetAsync(string objectKey, string fileName, string? contentType, CancellationToken cancellationToken)
    {
        var client = Require();
        try
        {
            var response = await client.GetObjectAsync(_bucket, objectKey, cancellationToken);
            return new StoredObject(response.ResponseStream, contentType ?? response.Headers.ContentType ?? "application/octet-stream", fileName);
        }
        catch (AmazonS3Exception exception) when (exception.StatusCode == System.Net.HttpStatusCode.NotFound)
        {
            throw new AppException(404, "File not found.");
        }
        catch (Exception)
        {
            throw new AppException(503, "The file could not be opened. Try again.");
        }
    }

    public async Task DeleteAsync(string objectKey, CancellationToken cancellationToken)
    {
        if (_client is null || string.IsNullOrWhiteSpace(objectKey)) return;
        try { await _client.DeleteObjectAsync(_bucket, objectKey, cancellationToken); }
        catch { /* The database row is already gone; a leftover object is cleaned up later. */ }
    }

    public void Dispose() => _client?.Dispose();

    private AmazonS3Client Require() =>
        _client ?? throw new AppException(503, "File storage is not configured.");
}
