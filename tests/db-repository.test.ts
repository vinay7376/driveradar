import { describe, expect, it } from 'vitest';
import { DEFAULT_JOBS } from '@/lib/data';
import {
  formatRelativeAge,
  jobToOpportunityInsert,
  opportunityRowToJob,
} from '@/db/repositories/opportunities';

describe('PostgreSQL opportunities repository mappers', () => {
  it('maps JobOpportunity to insert row with stable externalKey fallback', () => {
    const sample = DEFAULT_JOBS[0];
    const row = jobToOpportunityInsert(sample);
    expect(row.externalKey).toBe(`local:${sample.id}`);
    expect(row.company).toBe(sample.company);
    expect(row.category).toBe(sample.category);
    expect(row.isTech).toBe(true);
    expect(row.isExpired).toBe(false);
    expect(row.lastCheckedAt).toBeInstanceOf(Date);
  });

  it('round-trips a database row back to JobOpportunity cleanly', () => {
    const now = new Date('2026-12-29T12:00:00Z');
    const createdAt = new Date('2026-12-29T09:00:00Z');
    const mapped = opportunityRowToJob(
      {
        id: '00000000-0000-0000-0000-000000000001',
        externalKey: 'gh:razorpay:123',
        submittedByUserId: null,
        company: 'Razorpay',
        role: 'SDE Intern',
        category: 'mnc',
        source: 'Greenhouse',
        applyUrl: 'https://boards.greenhouse.io/razorpaysoftwareprivatelimited/jobs/123',
        batch: ['2026'],
        minCgpa: 7.5,
        eligibleBranches: ['CSE', 'IT'],
        employmentType: 'internship',
        city: 'Bengaluru',
        workMode: 'Hybrid',
        ctc: '₹45k/mo',
        teamSize: null,
        stage: null,
        venue: null,
        driveDate: null,
        docs: null,
        founderEmail: null,
        isTech: true,
        skills: ['TypeScript', 'React'],
        description: 'Build payment checkout UI.',
        isExpired: false,
        lastCheckedAt: now,
        createdAt,
        updatedAt: now,
      },
      { active: 5, oa: 2, bpo: 0, closed: 0 }
    );

    expect(mapped.company).toBe('Razorpay');
    expect(mapped.minCgpa).toBe(7.5);
    expect(mapped.eligibleBranches).toEqual(['CSE', 'IT']);
    expect(mapped.votes.active).toBe(5);
    expect(formatRelativeAge(createdAt, now)).toBe('3h ago');
  });
});
