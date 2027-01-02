import { describe, expect, it } from 'vitest';
import { generateGmailAppsScript, normalizeBaseUrl } from '@/lib/gmail-apps-script';

describe('gmail-apps-script generator', () => {
  it('normalizes valid origins and falls back on invalid URLs', () => {
    expect(normalizeBaseUrl('https://driveradar-nine.vercel.app/foo/bar/')).toBe(
      'https://driveradar-nine.vercel.app'
    );
    expect(normalizeBaseUrl('javascript:alert(1)')).toBe('https://driveradar-nine.vercel.app');
    expect(normalizeBaseUrl('')).toBe('https://driveradar-nine.vercel.app');
  });

  it('generates a working Apps Script with custom interval and lookback days', () => {
    const code = generateGmailAppsScript({
      apiBaseUrl: 'https://driveradar.in/',
      intervalMinutes: 10,
      lookbackDays: 7,
    });

    expect(code).toContain("const DRIVERADAR_API = 'https://driveradar.in/api/email-intel';");
    expect(code).toContain('const LOOKBACK_DAYS = 7;');
    expect(code).toContain('.everyMinutes(10)');
    expect(code).toContain('setupDriveRadarTrigger');
    expect(code).toContain('DriveRadar-ScamWarning');
    expect(code).toContain('DriveRadar-Synced');
  });

  it('clamps out-of-range lookback days safely', () => {
    const low = generateGmailAppsScript({ apiBaseUrl: 'https://example.com', lookbackDays: 0 });
    const high = generateGmailAppsScript({ apiBaseUrl: 'https://example.com', lookbackDays: 99 });
    expect(low).toContain('const LOOKBACK_DAYS = 1;');
    expect(high).toContain('const LOOKBACK_DAYS = 14;');
  });
});
