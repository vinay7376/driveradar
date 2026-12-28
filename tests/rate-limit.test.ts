import { beforeEach, describe, expect, it } from 'vitest';
import { checkRateLimit, resetRateLimitBuckets } from '@/lib/rate-limit';

describe('checkRateLimit', () => {
  beforeEach(() => resetRateLimitBuckets());

  it('allows requests up to limit and blocks subsequent ones within window', () => {
    const t0 = 1_000_000;
    expect(checkRateLimit('tailor:ip1', 2, 60_000, t0)).toEqual({
      allowed: true,
      remaining: 1,
      retryAfterSeconds: 0,
    });
    expect(checkRateLimit('tailor:ip1', 2, 60_000, t0 + 1000)).toEqual({
      allowed: true,
      remaining: 0,
      retryAfterSeconds: 0,
    });
    const blocked = checkRateLimit('tailor:ip1', 2, 60_000, t0 + 2000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(57);
  });

  it('resets allowance after window expires', () => {
    const t0 = 1_000_000;
    expect(checkRateLimit('sync:ip2', 1, 10_000, t0).allowed).toBe(true);
    expect(checkRateLimit('sync:ip2', 1, 10_000, t0 + 5_000).allowed).toBe(false);
    expect(checkRateLimit('sync:ip2', 1, 10_000, t0 + 11_000).allowed).toBe(true);
  });
});
