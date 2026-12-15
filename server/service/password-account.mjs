import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const invalid = [401, { error: 'invalid_credentials' }];
const limited = [429, { error: 'try_later' }];
const dummy = '0'.repeat(32) + ':' + '0'.repeat(64);

export async function encode(secret, salt = randomBytes(16).toString('hex')) {
  const key = await derive(secret, salt, 32, options);
  return salt + ':' + key.toString('hex');
}

export async function matches(secret, stored = dummy) {
  stored=typeof stored==='string'?stored:dummy;
  const candidate = await encode(secret, stored.split(':')[0]);
  return timingSafeEqual(Buffer.from(candidate), Buffer.from(stored));
}

// Commit throttling independently so failed attempts and concurrent requests count.
export async function allow(pool, key, limit) {
  const bucket = createHash('sha256').update(key).digest('hex');
  const result = await pool.query(`
    INSERT INTO auth_attempts VALUES ($1, 1, now() + interval '10 minutes')
    ON CONFLICT (bucket) DO UPDATE SET
      attempts = CASE WHEN auth_attempts.expires_at <= now() THEN 1 ELSE auth_attempts.attempts + 1 END,
      expires_at = CASE WHEN auth_attempts.expires_at <= now() THEN excluded.expires_at ELSE auth_attempts.expires_at END
    RETURNING attempts`, [bucket]);
  return result.rows[0].attempts <= limit;
}

export async function passwordAccount({ pool, transaction, action, input, address, startSession }) {
  const username = typeof input.username === 'string' ? input.username.trim().toLowerCase() : '';
  const password = input.password;
  if (!/^[a-z0-9_]{4,32}$/.test(username) || typeof password !== 'string' ||
      password.length < 10 || password.length > 128 || !password.trim()) {
    return [400, { error: 'invalid_format' }];
  }
  if (!await allow(pool, 'address:' + address, 60)) return limited;
  await pool.query('DELETE FROM auth_attempts WHERE expires_at <= now()');
  if (!await allow(pool, action + ':' + username, 8)) return limited;

  const register = action === 'register';
  const reset = action === 'recover';
  const code = reset && typeof input.code === 'string' ? input.code.replace(/[-\s]/g, '').toLowerCase() : '';
  if (reset && !/^[0-9a-f]{32}$/.test(code)) return invalid;

  const recovery = (register || reset) ? randomBytes(16).toString('hex') : null;
  const credentials = recovery ? [await encode(password), await encode(recovery)] : [];
  return transaction(async db => {
    let id;
    if (register) {
      const result = await db.query(`
        INSERT INTO accounts(username,password_hash,recovery_hash) VALUES ($1,$2,$3)
        ON CONFLICT(username) DO NOTHING RETURNING id`, [username, ...credentials]);
      if (!result.rowCount) return [409, { error: 'username_taken' }];
      id = result.rows[0].id;
    } else {
      const { rows: [account] } = await db.query(`
        SELECT id,password_hash,recovery_hash FROM accounts
        WHERE username=$1 AND login_email IS NULL AND erased_at IS NULL FOR UPDATE`, [username]);
      const valid = await matches(reset ? code : password, reset ? account?.recovery_hash : account?.password_hash);
      if (!account || !valid) return invalid;
      id = account.id;
      if (reset) {
        await db.query('UPDATE accounts SET password_hash=$2,recovery_hash=$3 WHERE id=$1', [id, ...credentials]);
        await db.query('DELETE FROM sessions WHERE account_id=$1', [id]);
      }
    }
    await startSession(db, id);
    await db.query('DELETE FROM auth_attempts WHERE bucket=$1', [
      createHash('sha256').update('signin:' + username).digest('hex')
    ]);
    return [200, { signedIn: true, recoveryCode: recovery?.match(/.{4}/g).join('-') }];
  });
}
