using Microsoft.EntityFrameworkCore;

namespace FutureSort.Lms.Infrastructure.Persistence;

public static class SchemaPatch
{
    public static Task ApplyAsync(LmsDbContext db, CancellationToken cancellationToken = default) =>
        db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS password_reset_tokens (
              id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
              account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
              token_hash text NOT NULL UNIQUE,
              expires_at timestamptz NOT NULL,
              used_at timestamptz,
              created_at timestamptz NOT NULL DEFAULT now()
            );
            CREATE INDEX IF NOT EXISTS password_reset_tokens_account_idx
              ON password_reset_tokens (account_id, created_at DESC);
            CREATE UNIQUE INDEX IF NOT EXISTS accounts_one_admin_idx
              ON accounts ((true)) WHERE role = 'admin';
            """, cancellationToken);
}
