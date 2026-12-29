import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

/**
 * Generates a cryptographically random 6-digit OTP and its SHA-256 hash.
 * Store ONLY the hash (plus expiry & attempt counter) in PostgreSQL/Redis.
 */
export function generateOtpChallenge(ttlMinutes = 10, nowMs = Date.now()): {
  code: string;
  codeHash: string;
  expiresAt: Date;
} {
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  return {
    code,
    codeHash: hashSecretToken(code),
    expiresAt: new Date(nowMs + ttlMinutes * 60_000),
  };
}

export function generateMagicLinkToken(ttlMinutes = 15, nowMs = Date.now()): {
  token: string;
  tokenHash: string;
  expiresAt: Date;
} {
  const token = randomBytes(32).toString('base64url');
  return {
    token,
    tokenHash: hashSecretToken(token),
    expiresAt: new Date(nowMs + ttlMinutes * 60_000),
  };
}

export function hashSecretToken(raw: string): string {
  return createHash('sha256').update(raw.trim()).digest('hex');
}

export function verifyHashedChallenge(
  submitted: string,
  storedHashHex: string,
  expiresAt: Date,
  nowMs = Date.now()
): boolean {
  if (!submitted || !storedHashHex) return false;
  if (expiresAt.getTime() <= nowMs) return false;

  const candidateHex = hashSecretToken(submitted);
  const a = Buffer.from(candidateHex, 'hex');
  const b = Buffer.from(storedHashHex, 'hex');
  if (a.length !== b.length || a.length === 0) return false;
  return timingSafeEqual(a, b);
}
