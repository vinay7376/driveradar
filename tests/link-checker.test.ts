import { describe, expect, it } from 'vitest';
import { classifyHttpStatus, isPublicHttpUrl } from '@/lib/link-checker';

describe('link-checker SSRF guards', () => {
  it('allows legitimate public HTTPS/HTTP job URLs', () => {
    expect(isPublicHttpUrl('https://boards.greenhouse.io/razorpaysoftwareprivatelimited/jobs/123')).toBe(true);
    expect(isPublicHttpUrl('https://jobs.lever.co/cred/abc')).toBe(true);
    expect(isPublicHttpUrl('http://example.com/careers')).toBe(true);
  });

  it('blocks loopback, RFC1918, metadata, credentials, bare hosts, and non-HTTP schemes', () => {
    const blocked = [
      'http://localhost:3000/api/ats-sync',
      'http://127.0.0.1/admin',
      'http://169.254.169.254/latest/meta-data/',
      'http://10.0.0.5/internal',
      'http://192.168.1.1/router',
      'http://172.16.0.1/private',
      'http://[::1]:8080/',
      'http://metadata.google.internal/computeMetadata/v1/',
      'http://intranet/jobs',
      'https://user:pass@example.com/jobs',
      'javascript:alert(1)',
      'file:///etc/passwd',
    ];
    for (const url of blocked) {
      expect(isPublicHttpUrl(url), `Expected blocked URL: ${url}`).toBe(false);
    }
  });

  it('classifies HTTP status codes honestly', () => {
    expect(classifyHttpStatus(200).alive).toBe(true);
    expect(classifyHttpStatus(404).alive).toBe(false);
    expect(classifyHttpStatus(410).alive).toBe(false);
    expect(classifyHttpStatus(403).alive).toBe(true); // bot-guarded ATS still alive
    expect(classifyHttpStatus(503).alive).toBe(false);
  });
});
