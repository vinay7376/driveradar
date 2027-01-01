import { describe, expect, it, vi } from 'vitest';
import {
  fetchCloudBootstrap,
  patchApplicationInCloud,
  pushProfileToCloud,
} from '../src/lib/cloud-sync';
import type { MasterProfile } from '../src/lib/types';

const sampleProfile: MasterProfile = {
  name: 'Vinay Pal',
  email: 'vinay@example.com',
  phone: '9999999999',
  city: 'Bengaluru',
  college: 'AKTU',
  batch: '2026',
  cgpa: '8.2',
  github: 'https://github.com/vinay7376',
  linkedin: 'https://linkedin.com/in/vinay',
  expectedCtc: '8 LPA',
  notice: 'Immediate',
  skills: ['TypeScript', 'React'],
  projects: [],
};

describe('cloud-sync helpers', () => {
  it('loads public postgres jobs without calling protected routes when unauthenticated', async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/v1/opportunities')) {
        return new Response(
          JSON.stringify({
            persistenceMode: 'postgres',
            items: [{ id: 'opp-1', company: 'Linear', role: 'Product Engineer' }],
          }),
          { status: 200 }
        );
      }
      if (url.includes('/api/v1/auth/session')) {
        return new Response(JSON.stringify({ authenticated: false }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: 'Authentication required.' }), { status: 401 });
    }) as unknown as typeof fetch;

    const result = await fetchCloudBootstrap(mockFetch);
    expect(result.authenticated).toBe(false);
    expect(result.opportunities).toHaveLength(1);
    expect(result.profile).toBeNull();
    expect(result.applications).toEqual([]);
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('hydrates profile and applications when session is authenticated', async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/v1/opportunities')) {
        return new Response(JSON.stringify({ persistenceMode: 'snapshot-fallback', items: [] }), {
          status: 200,
        });
      }
      if (url.includes('/api/v1/auth/session')) {
        return new Response(JSON.stringify({ authenticated: true }), { status: 200 });
      }
      if (url.includes('/api/v1/profile')) {
        return new Response(JSON.stringify({ profile: sampleProfile }), { status: 200 });
      }
      return new Response(
        JSON.stringify({ items: [{ id: '11111111-1111-4111-8111-111111111111', company: 'Stripe' }] }),
        { status: 200 }
      );
    }) as unknown as typeof fetch;

    const result = await fetchCloudBootstrap(mockFetch);
    expect(result.authenticated).toBe(true);
    expect(result.profile?.name).toBe('Vinay Pal');
    expect(result.applications).toHaveLength(1);
    expect(result.opportunities).toEqual([]);
  });

  it('handles network failures and invalid UUID patches gracefully', async () => {
    const failingFetch = vi.fn(async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;

    expect(await pushProfileToCloud(sampleProfile, failingFetch)).toBe(false);
    expect(await patchApplicationInCloud('not-a-uuid', { status: 'oa' }, failingFetch)).toBe(false);
    expect(failingFetch).toHaveBeenCalledTimes(1);
  });
});
