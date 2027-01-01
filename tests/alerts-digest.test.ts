import { describe, expect, it } from 'vitest';
import { buildAlertsDigest, filterAlertOpportunities } from '@/lib/alerts-digest';
import type { JobOpportunity } from '@/lib/types';

const NOW = Date.parse('2027-01-01T12:00:00Z');

const SAMPLE_JOBS: JobOpportunity[] = [
  {
    id: 'j1',
    company: 'Groww',
    role: 'SDE Intern',
    category: 'campus',
    source: 'Greenhouse',
    applyUrl: 'https://boards.greenhouse.io/groww/jobs/1',
    batch: ['2027'],
    city: 'Bengaluru',
    workMode: 'On-Site',
    ctc: 'See official portal',
    postedAgo: '2h ago',
    postedAt: new Date(NOW - 2 * 60 * 60 * 1000).toISOString(),
    isTech: true,
    skills: ['TypeScript', 'React', 'DSA'],
    description: 'Build investment flows',
    votes: { active: 1, oa: 0, bpo: 0, closed: 0 },
  },
  {
    id: 'j2',
    company: 'Supabase',
    role: 'Full Stack Engineer',
    category: 'startup',
    source: 'Ashby',
    applyUrl: 'javascript:alert(1)',
    batch: ['2026'],
    city: 'Remote',
    workMode: 'Remote',
    ctc: 'See official portal',
    postedAgo: '10d ago',
    postedAt: new Date(NOW - 10 * 24 * 60 * 60 * 1000).toISOString(),
    isTech: true,
    skills: ['PostgreSQL', 'TypeScript'],
    description: 'Work on Studio',
    votes: { active: 1, oa: 0, bpo: 0, closed: 0 },
  },
  {
    id: 'j3',
    company: 'BPO Co',
    role: 'Voice Process Executive',
    category: 'walkin',
    source: 'Manual',
    batch: ['2026'],
    city: 'Bengaluru',
    workMode: 'On-Site',
    ctc: '2.5 LPA',
    postedAgo: '1h ago',
    postedAt: new Date(NOW - 60 * 60 * 1000).toISOString(),
    isTech: false,
    skills: [],
    description: 'Inbound calling',
    votes: { active: 0, oa: 0, bpo: 5, closed: 0 },
  },
];

describe('alerts-digest', () => {
  it('filters out non-tech jobs and respects city + maxAgeHours', () => {
    const freshBengaluru = filterAlertOpportunities(
      SAMPLE_JOBS,
      { city: 'Bengaluru', maxAgeHours: 24 },
      NOW
    );
    expect(freshBengaluru).toHaveLength(1);
    expect(freshBengaluru[0].company).toBe('Groww');
  });

  it('blocks unsafe javascript: URLs in WhatsApp, Telegram, and email output', () => {
    const digest = buildAlertsDigest(SAMPLE_JOBS, { workMode: 'Remote' }, 'https://driveradar-nine.vercel.app', NOW);
    expect(digest.count).toBe(1);
    expect(digest.whatsappText).not.toContain('javascript:');
    expect(digest.telegramText).not.toContain('javascript:');
    expect(digest.emailBody).not.toContain('javascript:');
    expect(digest.whatsappText).toContain('Supabase');
  });

  it('returns clear empty message when no live roles match', () => {
    const digest = buildAlertsDigest(SAMPLE_JOBS, { city: 'Indore' }, 'https://driveradar-nine.vercel.app', NOW);
    expect(digest.count).toBe(0);
    expect(digest.whatsappText).toContain('No verified live roles matched');
  });
});
