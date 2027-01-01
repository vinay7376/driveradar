import { describe, expect, it } from 'vitest';
import { getRoleCategory, matchesRoleCategory, ROLE_CATEGORIES } from '@/lib/role-categories';
import type { JobOpportunity } from '@/lib/types';

function makeJob(overrides: Partial<JobOpportunity>): JobOpportunity {
  return {
    id: 'j1',
    company: 'TestCo',
    role: 'Software Engineer',
    category: 'mnc',
    source: 'Greenhouse',
    batch: ['2026'],
    city: 'Bengaluru',
    workMode: 'Hybrid',
    ctc: 'See official portal',
    postedAgo: '1h ago',
    isTech: true,
    skills: ['TypeScript'],
    description: 'Engineering role',
    votes: { active: 1, oa: 0, bpo: 0, closed: 0 },
    ...overrides,
  };
}

describe('role-categories', () => {
  it('exposes unique slugs and resolves lookup case-insensitively', () => {
    const slugs = new Set(ROLE_CATEGORIES.map((c) => c.slug));
    expect(slugs.size).toBe(ROLE_CATEGORIES.length);
    expect(getRoleCategory('BACKEND')?.shortLabel).toBe('Backend');
    expect(getRoleCategory('unknown-role')).toBeUndefined();
  });

  it('matches engineering role tracks accurately and excludes non-tech jobs', () => {
    const internCat = getRoleCategory('internships')!;
    const frontendCat = getRoleCategory('frontend')!;
    const dataCat = getRoleCategory('data-ai')!;

    expect(matchesRoleCategory(makeJob({ role: 'SDE Intern - Summer 2027' }), internCat)).toBe(true);
    expect(matchesRoleCategory(makeJob({ role: 'Product Designer', employmentType: 'internship' }), internCat)).toBe(true);
    expect(matchesRoleCategory(makeJob({ role: 'Frontend Engineer (React)' }), frontendCat)).toBe(true);
    expect(matchesRoleCategory(makeJob({ role: 'Applied AI Engineer' }), dataCat)).toBe(true);
    expect(matchesRoleCategory(makeJob({ role: 'Data Entry Intern', isTech: false }), internCat)).toBe(false);
  });
});
