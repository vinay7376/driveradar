import { describe, expect, it } from 'vitest';
import { GET as getSession } from '@/app/api/v1/auth/session/route';
import { POST as postLogout } from '@/app/api/v1/auth/logout/route';
import {
  generateMagicLinkToken,
  generateOtpChallenge,
  verifyHashedChallenge,
} from '@/lib/passwordless';

describe('passwordless OTP, magic link & auth session endpoints', () => {
  it('generates 6-digit OTPs and verifies timing-safely with expiry', () => {
    const now = Date.now();
    const otp = generateOtpChallenge(10, now);
    expect(otp.code).toMatch(/^\d{6}$/);
    expect(otp.codeHash).not.toBe(otp.code);
    expect(verifyHashedChallenge(otp.code, otp.codeHash, otp.expiresAt, now + 1000)).toBe(true);
    expect(verifyHashedChallenge('000000' === otp.code ? '111111' : '000000', otp.codeHash, otp.expiresAt, now + 1000)).toBe(false);
    expect(verifyHashedChallenge(otp.code, otp.codeHash, otp.expiresAt, now + 11 * 60_000)).toBe(false);
  });

  it('generates high-entropy magic-link tokens and verifies hashed match', () => {
    const now = Date.now();
    const ml = generateMagicLinkToken(15, now);
    expect(ml.token.length).toBeGreaterThanOrEqual(40);
    expect(verifyHashedChallenge(ml.token, ml.tokenHash, ml.expiresAt, now + 5000)).toBe(true);
  });

  it('returns unauthenticated session safely and clears cookie on logout', async () => {
    const res = await getSession(new Request('http://localhost:3000/api/v1/auth/session'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.authenticated).toBe(false);
    expect(body.user).toBeNull();

    const logoutRes = await postLogout();
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers.get('set-cookie')).toContain('Max-Age=0');
    expect(logoutRes.headers.get('set-cookie')).toContain('HttpOnly');
  });
});
