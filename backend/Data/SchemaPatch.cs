using Microsoft.EntityFrameworkCore;

namespace Data;

public static class SchemaPatch
{
    public static async Task ApplyAsync(LmsDbContext db, CancellationToken cancellationToken = default)
    {
        await db.Database.ExecuteSqlRawAsync("""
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
            CREATE TABLE IF NOT EXISTS notification_preferences (
              account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
              deadlines boolean NOT NULL DEFAULT true,
              grades boolean NOT NULL DEFAULT true,
              announcements boolean NOT NULL DEFAULT true,
              messages boolean NOT NULL DEFAULT true,
              classes boolean NOT NULL DEFAULT true
            );
            INSERT INTO institution_settings (id)
            VALUES (1)
            ON CONFLICT (id) DO NOTHING;
            INSERT INTO registration_form_fields (position, name, mode, removable)
            SELECT 0, 'Full name', 'Required', false
            WHERE NOT EXISTS (SELECT 1 FROM registration_form_fields);
            INSERT INTO registration_form_fields (position, name, mode, removable)
            SELECT 1, 'Email', 'Required', false
            WHERE NOT EXISTS (SELECT 1 FROM registration_form_fields WHERE position = 1);
            INSERT INTO registration_form_fields (position, name, mode, removable)
            SELECT 2, 'Phone', 'Optional', false
            WHERE NOT EXISTS (SELECT 1 FROM registration_form_fields WHERE position = 2);
            INSERT INTO registration_form_fields (position, name, mode, removable)
            SELECT 3, 'Track', 'Optional', false
            WHERE NOT EXISTS (SELECT 1 FROM registration_form_fields WHERE position = 3);
            """, cancellationToken);
    }
}
