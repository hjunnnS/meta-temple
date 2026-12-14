ALTER TABLE accounts
 ADD COLUMN username text UNIQUE,
 ADD COLUMN password_hash text,
 ADD COLUMN recovery_hash text,
 ADD CONSTRAINT complete_credentials CHECK (
   num_nonnulls(username,password_hash,recovery_hash) IN (0,3)
 );
CREATE TABLE auth_attempts (
 bucket text PRIMARY KEY,
 attempts integer NOT NULL,
 expires_at timestamptz NOT NULL
);
CREATE INDEX auth_attempts_expiry ON auth_attempts(expires_at);
