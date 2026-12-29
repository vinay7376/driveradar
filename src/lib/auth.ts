import { createHmac, timingSafeEqual } from 'node:crypto';

export type UserRole = 'student' | 'founder' | 'tpo' | 'admin';

export interface SessionPayload {
  userId: string;
  email: string;
  role: UserRole;
  exp: number; // Unix timestamp in seconds
}

export const SESSION_COOKIE_NAME = 'driveradar_session';
export const DEFAULT_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

const ROLE_ALLOW_SETS: Record<UserRole, readonly UserRole[]> = {
  student: ['student', 'founder', 'tpo', 'admin'],
  founder: ['founder', 'admin'],
  tpo: ['tpo', 'admin'],
  admin: ['admin'],
};

function getAuthSecret(): string | null {
  const secret = process.env.AUTH_SECRET?.trim();
  if (!secret || secret.length < 32) return null;
  return secret;
}

export function isAuthConfigured(): boolean {
  return getAuthSecret() !== null;
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function sign(payloadB64: string, secret: string): string {
  return createHmac('sha256', secret).update(payloadB64).digest('base64url');
}

/**
 * Issues a signed HMAC-SHA256 session token.
 * Requires AUTH_SECRET (>= 32 chars) — fails closed when unset.
 */
export function createSessionToken(
  user: Omit<SessionPayload, 'exp'>,
  ttlSeconds = DEFAULT_SESSION_TTL_SECONDS,
  nowMs = Date.now()
): string {
  const secret = getAuthSecret();
  if (!secret) {
    throw new Error('AUTH_SECRET (>= 32 chars) must be set to issue session tokens.');
  }
  const payload: SessionPayload = {
    ...user,
    exp: Math.floor(nowMs / 1000) + ttlSeconds,
  };
  const payloadB64 = base64UrlEncode(JSON.stringify(payload));
  const signature = sign(payloadB64, secret);
  return `${payloadB64}.${signature}`;
}

export function verifySessionToken(
  token: string | undefined | null,
  nowMs = Date.now()
): SessionPayload | null {
  const secret = getAuthSecret();
  if (!secret || !token) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;

  const expectedSig = sign(payloadB64, secret);
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as Partial<SessionPayload>;
    if (
      typeof parsed.userId !== 'string' ||
      !parsed.userId ||
      typeof parsed.email !== 'string' ||
      !parsed.email ||
      (parsed.role !== 'student' &&
        parsed.role !== 'founder' &&
        parsed.role !== 'tpo' &&
        parsed.role !== 'admin') ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (parsed.exp <= Math.floor(nowMs / 1000)) return null;
    return parsed as SessionPayload;
  } catch {
    return null;
  }
}

export function extractCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx < 0) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(eqIdx + 1).trim());
    }
  }
  return null;
}

export function getSessionFromRequest(request: Request): SessionPayload | null {
  const cookieToken = extractCookieValue(request.headers.get('cookie'), SESSION_COOKIE_NAME);
  if (cookieToken) return verifySessionToken(cookieToken);

  const authHeader = request.headers.get('authorization');
  if (authHeader?.toLowerCase().startsWith('bearer ')) {
    return verifySessionToken(authHeader.slice(7).trim());
  }
  return null;
}

export function hasRequiredRole(role: UserRole, required: UserRole): boolean {
  return ROLE_ALLOW_SETS[required].includes(role);
}

export function buildSessionCookieHeader(
  token: string,
  maxAgeSeconds = DEFAULT_SESSION_TTL_SECONDS
): string {
  const isProd = process.env.NODE_ENV === 'production';
  const secure = isProd ? '; Secure' : '';
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`;
}
