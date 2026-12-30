import { afterEach, describe, expect, it } from 'vitest';
import { GET as getResumes, POST as postResume } from '@/app/api/v1/resumes/route';
import { deriveDisplayName } from '@/db/repositories/users';
import { createSessionToken } from '@/lib/auth';

describe('users display name derivation & /api/v1/resumes guards', () => {
  const origSecret = process.env.AUTH_SECRET;
  const origDb = process.env.DATABASE_URL;
  const origUrl = process.env.SUPABASE_URL;
  const origKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  afterEach(() => {
    if (origSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = origSecret;
    if (origDb === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = origDb;
    if (origUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = origUrl;
    if (origKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = origKey;
  });

  it('derives clean display names from email or explicit fallback', () => {
    expect(deriveDisplayName('aarav.sharma_26@gmail.com')).toBe('Aarav Sharma 26');
    expect(deriveDisplayName('x@y.com', 'Vinay Pal')).toBe('Vinay Pal');
    expect(deriveDisplayName('@invalid')).toBe('Student');
  });

  it('blocks unauthenticated access to /api/v1/resumes with 401', async () => {
    expect((await getResumes(new Request('http://localhost:3000/api/v1/resumes'))).status).toBe(401);
    expect(
      (await postResume(new Request('http://localhost:3000/api/v1/resumes', { method: 'POST' }))).status
    ).toBe(401);
  });

  it('returns 503 when authenticated but cloud DB/Storage is unset', async () => {
    process.env.AUTH_SECRET = 'r'.repeat(40);
    delete process.env.DATABASE_URL;
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    const token = createSessionToken({
      userId: '11111111-1111-1111-1111-111111111111',
      email: 'student@example.com',
      role: 'student',
    });
    const headers = { authorization: `Bearer ${token}` };

    expect((await getResumes(new Request('http://localhost:3000/api/v1/resumes', { headers }))).status).toBe(503);
    expect(
      (await postResume(new Request('http://localhost:3000/api/v1/resumes', { method: 'POST', headers }))).status
    ).toBe(503);
  });
});
