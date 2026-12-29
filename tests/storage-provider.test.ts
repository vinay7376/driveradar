import { afterEach, describe, expect, it } from 'vitest';
import {
  buildResumeStorageKey,
  createSignedResumeUrl,
  isSupabaseStorageConfigured,
  uploadResumeToSupabase,
} from '@/lib/storage-provider';

describe('Supabase Storage resume helper guards', () => {
  const origUrl = process.env.SUPABASE_URL;
  const origKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  afterEach(() => {
    if (origUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = origUrl;
    if (origKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = origKey;
  });

  it('builds safe, user-scoped storage keys and rejects traversal or unsupported extensions', () => {
    const built = buildResumeStorageKey('user_123', '../../Resume Final.PDF');
    expect(built.mimeType).toBe('application/pdf');
    expect(built.storageKey).toMatch(/^user_123\/[0-9a-f-]+\.pdf$/);
    expect(built.storageKey).not.toContain('..');

    expect(() => buildResumeStorageKey('user_123', 'script.exe')).toThrow(/Unsupported/i);
    expect(() => buildResumeStorageKey('///', 'resume.pdf')).toThrow(/userId/i);
  });

  it('fails closed when SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing', async () => {
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    expect(isSupabaseStorageConfigured()).toBe(false);

    await expect(
      uploadResumeToSupabase('user_123', 'cv.pdf', new Uint8Array([1, 2, 3]))
    ).rejects.toThrow(/not configured/i);
    await expect(createSignedResumeUrl('user_123/abc.pdf')).rejects.toThrow(/not configured/i);
  });
});
