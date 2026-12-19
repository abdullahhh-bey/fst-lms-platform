namespace Application.Files;

public sealed record StoredObject(Stream Content, string ContentType, string FileName);

public interface IFileStore
{
    bool IsConfigured { get; }
    string Bucket { get; }
    Task PutAsync(string objectKey, Stream content, string contentType, CancellationToken cancellationToken);
    Task<StoredObject> GetAsync(string objectKey, string fileName, string? contentType, CancellationToken cancellationToken);
    Task DeleteAsync(string objectKey, CancellationToken cancellationToken);
}
