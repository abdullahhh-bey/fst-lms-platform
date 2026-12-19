namespace FutureSort.Lms.Application.Auth;

public sealed class AppException : Exception
{
    public AppException(int status, string message, IReadOnlyDictionary<string, string>? fields = null)
        : base(message)
    {
        Status = status;
        Fields = fields;
    }

    public int Status { get; }
    public IReadOnlyDictionary<string, string>? Fields { get; }
}
