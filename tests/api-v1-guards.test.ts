import { afterEach, describe, expect, it } from 'vitest';
import { GET as getApplications, POST as postApplication } from '@/app/api/v1/applications/route';
import { DELETE as deleteApplication, PATCH as patchApplication } from '@/app/api/v1/applications/[id]/route';
import { GET as getOpportunities } from '@/app/api/v1/opportunities/route';
import { createSessionToken } from '@/lib/auth';

describe('API v1 guards, pagination & snapshot fallback', () => {
  const origDb = process.env.DATABASE_URL;
  const origAuth = process.env.AUTH_SECRET;

  afterEach(() => {
    if (origDb === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = origDb;
    if (origAuth === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = origAuth;
  });

  it('serves filtered, paginated snapshot opportunities when DATABASE_URL is unset', async () => {
    delete process.env.DATABASE_URL;
    const res = await getOpportunities(
      new Request('http://localhost:3000/api/v1/opportunities?category=startup&limit=2&offset=0')
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.persistenceMode).toBe('snapshot-fallback');
    expect(data.items.length).toBeLessThanOrEqual(2);
    expect(data.items.every((j: { category: string; isTech: boolean }) => j.category === 'startup' && j.isTech)).toBe(true);

    const bad = await getOpportunities(
      new Request('http://localhost:3000/api/v1/opportunities?category=invalid')
    );
    expect(bad.status).toBe(400);
  });

  it('blocks unauthenticated access to /api/v1/applications with HTTP 401', async () => {
    const g = await getApplications(new Request('http://localhost:3000/api/v1/applications'));
    expect(g.status).toBe(401);

    const p = await postApplication(
      new Request('http://localhost:3000/api/v1/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
    );
    expect(p.status).toBe(401);

    const d = await deleteApplication(
      new Request('http://localhost:3000/api/v1/applications/11111111-1111-1111-1111-111111111111', {
        method: 'DELETE',
      }),
      { params: Promise.resolve({ id: '11111111-1111-1111-1111-111111111111' }) }
    );
    expect(d.status).toBe(401);
  });

  it('returns 400 on invalid UUID and 503 when authenticated but DATABASE_URL is unset', async () => {
    process.env.AUTH_SECRET = 'z'.repeat(40);
    delete process.env.DATABASE_URL;
    const token = createSessionToken({
      userId: '11111111-1111-1111-1111-111111111111',
      email: 'student@example.com',
      role: 'student',
    });
    const headers = { authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

    const badId = await patchApplication(
      new Request('http://localhost:3000/api/v1/applications/not-a-uuid', {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status: 'oa' }),
      }),
      { params: Promise.resolve({ id: 'not-a-uuid' }) }
    );
    expect(badId.status).toBe(400);

    const noDb = await getApplications(
      new Request('http://localhost:3000/api/v1/applications', { headers })
    );
    expect(noDb.status).toBe(503);
  });
});
