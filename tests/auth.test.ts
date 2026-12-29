import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  buildSessionCookieHeader,
  createSessionToken,
  getSessionFromRequest,
  hasRequiredRole,
  isAuthConfigured,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/auth';

const TEST_SECRET = 'a'.repeat(40);

describe('auth session tokens & RBAC guards', () => {
  const originalSecret = process.env.AUTH_SECRET;

  beforeEach(() => {
    process.env.AUTH_SECRET = TEST_SECRET;
  });

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = originalSecret;
  });

  it('signs and verifies valid session tokens round-trip', () => {
    const now = Date.now();
    const token = createSessionToken(
      { userId: '11111111-1111-1111-1111-111111111111', email: 'student@example.com', role: 'student' },
      3600,
      now
    );
    const verified = verifySessionToken(token, now + 1000);
    expect(verified).toMatchObject({
      userId: '11111111-1111-1111-1111-111111111111',
      email: 'student@example.com',
      role: 'student',
    });
  });

  it('rejects tampered signatures and expired tokens', () => {
    const now = Date.now();
    const token = createSessionToken(
      { userId: '11111111-1111-1111-1111-111111111111', email: 'student@example.com', role: 'student' },
      60,
      now
    );
    const tampered = `${token.slice(0, -2)}xx`;
    expect(verifySessionToken(tampered, now)).toBeNull();
    expect(verifySessionToken(token, now + 61_000)).toBeNull();
  });

  it('fails closed when AUTH_SECRET is missing or too short', () => {
    delete process.env.AUTH_SECRET;
    expect(isAuthConfigured()).toBe(false);
    expect(() =>
      createSessionToken({ userId: 'u1', email: 'a@b.com', role: 'student' })
    ).toThrow(/AUTH_SECRET/i);
    expect(verifySessionToken('abc.def')).toBeNull();

    process.env.AUTH_SECRET = 'short';
    expect(isAuthConfigured()).toBe(false);
  });

  it('extracts sessions from cookie or Bearer header and enforces RBAC', () => {
    const token = createSessionToken({
      userId: 'u-founder',
      email: 'founder@startup.in',
      role: 'founder',
    });
    const cookieReq = new Request('http://localhost:3000/api/v1/applications', {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}` },
    });
    expect(getSessionFromRequest(cookieReq)?.role).toBe('founder');

    const bearerReq = new Request('http://localhost:3000/api/v1/applications', {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(getSessionFromRequest(bearerReq)?.userId).toBe('u-founder');

    expect(hasRequiredRole('admin', 'founder')).toBe(true);
    expect(hasRequiredRole('founder', 'admin')).toBe(false);
    expect(hasRequiredRole('student', 'tpo')).toBe(false);
    expect(hasRequiredRole('tpo', 'tpo')).toBe(true);
    expect(buildSessionCookieHeader(token)).toContain('HttpOnly');
    expect(buildSessionCookieHeader(token)).toContain('SameSite=Lax');
  });
});
