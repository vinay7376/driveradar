import { afterEach, describe, expect, it } from 'vitest';
import { GET as getProfile, PUT as putProfile } from '@/app/api/v1/profile/route';
import { POST as postVote } from '@/app/api/v1/votes/route';
import { createSessionToken } from '@/lib/auth';

describe('API v1 profile & votes guards', () => {
  const origDb = process.env.DATABASE_URL;
  const origAuth = process.env.AUTH_SECRET;

  afterEach(() => {
    if (origDb === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = origDb;
    if (origAuth === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = origAuth;
  });

  it('rejects unauthenticated requests with 401', async () => {
    expect((await getProfile(new Request('http://localhost:3000/api/v1/profile'))).status).toBe(401);
    expect(
      (
        await putProfile(
          new Request('http://localhost:3000/api/v1/profile', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: '{}',
          })
        )
      ).status
    ).toBe(401);
    expect(
      (
        await postVote(
          new Request('http://localhost:3000/api/v1/votes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: '{}',
          })
        )
      ).status
    ).toBe(401);
  });

  it('returns 503 when authenticated but DATABASE_URL is unset', async () => {
    process.env.AUTH_SECRET = 'k'.repeat(40);
    delete process.env.DATABASE_URL;
    const token = createSessionToken({
      userId: '11111111-1111-1111-1111-111111111111',
      email: 'student@example.com',
      role: 'student',
    });
    const headers = { authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

    expect((await getProfile(new Request('http://localhost:3000/api/v1/profile', { headers }))).status).toBe(503);
    expect(
      (
        await postVote(
          new Request('http://localhost:3000/api/v1/votes', {
            method: 'POST',
            headers,
            body: JSON.stringify({
              opportunityId: '22222222-2222-2222-2222-222222222222',
              kind: 'active',
            }),
          })
        )
      ).status
    ).toBe(503);
  });
});
