import { afterEach, describe, expect, it } from 'vitest';
import { createSessionToken } from '@/lib/auth';
import { getAuthenticatedUser } from '@/lib/auth-user';

describe('unified getAuthenticatedUser resolver', () => {
  const origSecret = process.env.AUTH_SECRET;
  const origUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const origAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  afterEach(() => {
    if (origSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = origSecret;
    if (origUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = origUrl;
    if (origAnon === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = origAnon;
  });

  it('resolves valid HMAC Bearer sessions with provider=hmac', async () => {
    process.env.AUTH_SECRET = 'm'.repeat(40);
    const token = createSessionToken({
      userId: '11111111-1111-1111-1111-111111111111',
      email: 'student@driveradar.in',
      role: 'student',
    });
    const req = new Request('http://localhost:3000/api/v1/profile', {
      headers: { authorization: `Bearer ${token}` },
    });
    const user = await getAuthenticatedUser(req);
    expect(user).toEqual({
      userId: '11111111-1111-1111-1111-111111111111',
      email: 'student@driveradar.in',
      role: 'student',
      provider: 'hmac',
    });
  });

  it('fails closed when neither HMAC nor Supabase Auth is active', async () => {
    delete process.env.AUTH_SECRET;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const req = new Request('http://localhost:3000/api/v1/profile');
    expect(await getAuthenticatedUser(req)).toBeNull();
  });
});
