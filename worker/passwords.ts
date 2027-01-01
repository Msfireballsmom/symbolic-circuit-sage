import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

// OWASP's scrypt setting for 16 MB of memory. Each hash records its own settings, so they can be raised later.
const N = 16384, R = 8, P = 5, KEY_BYTES = 32;

function derive(password: string, salt: Uint8Array, n: number, r: number, p: number, bytes: number) {
  return scryptSync(password.normalize('NFKC'), salt, bytes, { N: n, r, p, maxmem: 64 * 1024 * 1024 });
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  return ['scrypt', N, R, P, salt.toString('base64'), derive(password, salt, N, R, P, KEY_BYTES).toString('base64')].join('$');
}

// Compared against when the email is unknown, so both cases take the same time.
let decoy: string | undefined;

export function verifyPassword(password: string, stored: string | null): boolean {
  decoy ??= hashPassword(randomBytes(32).toString('hex'));
  const [scheme, n, r, p, salt, key] = (stored ?? decoy).split('$');
  if (scheme !== 'scrypt') return false;
  const expected = Buffer.from(key, 'base64');
  const actual = derive(password, Buffer.from(salt, 'base64'), Number(n), Number(r), Number(p), expected.length);
  return timingSafeEqual(actual, expected) && stored !== null;
}
