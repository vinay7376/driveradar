import { afterEach, describe, expect, it } from 'vitest';
import { getSupabasePublicEnv, isSupabaseAuthConfigured, sanitizeNextPath } from '@/lib/supabase/env';

describe('Supabase SSR env helpers & open-redirect guard', () => {
  const origUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const origAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const origPub = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  afterEach(() => {
    if (origUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = origUrl;
    if (origAnon === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = origAnon;
    if (origPub === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = origPub;
  });

  it('returns null when Supabase public env vars are missing or malformed', () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    expect(isSupabaseAuthConfigured()).toBe(false);
    expect(getSupabasePublicEnv()).toBeNull();

    process.env.NEXT_PUBLIC_SUPABASE_URL = 'ftp://invalid.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
    expect(getSupabasePublicEnv()).toBeNull();
  });

  it('supports both ANON_KEY and PUBLISHABLE_KEY env naming', () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_123';
    expect(isSupabaseAuthConfigured()).toBe(true);
    expect(getSupabasePublicEnv()).toEqual({
      url: 'https://example.supabase.co',
      anonKey: 'sb_publishable_123',
    });
  });

  it('blocks open-redirect targets on callback/confirm next param', () => {
    expect(sanitizeNextPath('/tracker')).toBe('/tracker');
    expect(sanitizeNextPath('/city/bengaluru?tab=walkin')).toBe('/city/bengaluru?tab=walkin');
    expect(sanitizeNextPath('https://evil.example.com')).toBe('/');
    expect(sanitizeNextPath('//evil.example.com/phish')).toBe('/');
    expect(sanitizeNextPath('/\\evil.example.com')).toBe('/');
    expect(sanitizeNextPath(null)).toBe('/');
  });
});
