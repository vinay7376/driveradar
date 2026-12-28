import { describe, expect, it } from 'vitest';
import { isFresherFriendlyTitle } from '@/lib/ats-fetchers';
import { FounderPostInputSchema } from '@/lib/founder-post';
import { isSafeHttpUrl } from '@/lib/types';

describe('SafeHttpUrlSchema & URL protocol validation', () => {
  it('allows only https and http URLs', () => {
    expect(isSafeHttpUrl('https://boards.greenhouse.io/razorpay/jobs/1')).toBe(true);
    expect(isSafeHttpUrl('http://company.example/careers')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeHttpUrl('not-a-url')).toBe(false);
  });

  it('rejects unsafe applyUrl inside FounderPostInputSchema', () => {
    const res = FounderPostInputSchema.safeParse({
      company: 'TestCo',
      role: 'Software Engineer',
      postType: 'startup',
      city: 'Bengaluru',
      workMode: 'Hybrid',
      ctc: '10 LPA',
      batches: ['2026'],
      skillsText: 'TypeScript',
      contactEmail: 'hi@testco.in',
      applyUrl: 'javascript:alert(1)',
      description: 'Build reliable backend software with our team.',
    });
    expect(res.success).toBe(false);
  });
});

describe('isFresherFriendlyTitle', () => {
  it('accepts fresher/entry-level engineering roles', () => {
    expect(isFresherFriendlyTitle('SDE Intern — Backend Platform')).toBe(true);
    expect(isFresherFriendlyTitle('Software Engineer Graduate (2026)')).toBe(true);
    expect(isFresherFriendlyTitle('Junior Full-Stack Developer')).toBe(true);
    expect(isFresherFriendlyTitle('Software Engineer')).toBe(true);
  });

  it('excludes senior, staff, principal, lead, manager, and numbered senior levels', () => {
    expect(isFresherFriendlyTitle('Senior Software Engineer')).toBe(false);
    expect(isFresherFriendlyTitle('Staff Frontend Engineer')).toBe(false);
    expect(isFresherFriendlyTitle('Principal Architect')).toBe(false);
    expect(isFresherFriendlyTitle('Engineering Manager')).toBe(false);
    expect(isFresherFriendlyTitle('Software Engineer III')).toBe(false);
    expect(isFresherFriendlyTitle('SDE 3 - Payments')).toBe(false);
    expect(isFresherFriendlyTitle('Account Executive')).toBe(false);
  });
});
