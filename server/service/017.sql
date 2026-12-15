ALTER TABLE accounts ADD COLUMN login_email text UNIQUE,
 ADD COLUMN email_verified_at timestamptz,
 ADD CHECK (email_verified_at IS NULL OR login_email IS NOT NULL);
CREATE TABLE email_verifications (
 account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 digest text UNIQUE NOT NULL,
 expires_at timestamptz NOT NULL,
 sent_at timestamptz NOT NULL DEFAULT now()
);
