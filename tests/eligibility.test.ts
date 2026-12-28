import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE } from '@/lib/data';
import { evaluateEligibility, inferEmploymentType, parseNumericCgpa } from '@/lib/eligibility';

describe('eligibility engine', () => {
  it('parses numeric CGPA formats safely', () => {
    expect(parseNumericCgpa('8.4 / 10')).toBe(8.4);
    expect(parseNumericCgpa('7.25')).toBe(7.25);
    expect(parseNumericCgpa('N/A')).toBeNull();
  });

  it('infers internship vs full-time role types', () => {
    expect(inferEmploymentType({ role: 'SDE Intern — Backend' })).toBe('internship');
    expect(inferEmploymentType({ role: 'Software Engineer Graduate' })).toBe('fulltime');
    expect(inferEmploymentType({ role: 'Trainee', employmentType: 'internship' })).toBe('internship');
  });

  it('marks matching batch, CGPA, and CS branch as eligible', () => {
    const res = evaluateEligibility(
      {
        role: 'SDE Intern',
        batch: ['2026', '2027'],
        city: 'Remote',
        workMode: 'Remote',
        minCgpa: 7.5,
        eligibleBranches: ['CSE', 'IT'],
        isTech: true,
      },
      DEFAULT_PROFILE
    );
    expect(res.eligible).toBe(true);
    expect(res.status).toBe('eligible');
    expect(res.reasons).toHaveLength(0);
  });

  it('flags batch mismatch and low CGPA clearly as ineligible', () => {
    const res = evaluateEligibility(
      {
        role: 'Graduate Engineer',
        batch: ['2025'],
        city: 'Bengaluru',
        workMode: 'On-Site',
        minCgpa: 9.0,
        isTech: true,
      },
      DEFAULT_PROFILE
    );
    expect(res.eligible).toBe(false);
    expect(res.status).toBe('ineligible');
    expect(res.reasons).toEqual(expect.arrayContaining(['Batch mismatch (2025 required)', 'CGPA below 9+']));
  });
});
