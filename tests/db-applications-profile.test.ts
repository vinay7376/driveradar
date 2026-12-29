import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE, DEFAULT_TRACKER } from '@/lib/data';
import {
  appendTimelineEvent,
  applicationRowToTrackerEntry,
  trackerEntryToApplicationInsert,
} from '@/db/repositories/applications';
import {
  dbRowsToMasterProfile,
  parseNumericCgpa,
  profileToDbInsert,
} from '@/db/repositories/profile';

describe('applications & profile DB repository mappers', () => {
  it('maps TrackerEntry cleanly with safe null opportunityId for non-UUID legacy ids', () => {
    const userId = '11111111-1111-1111-1111-111111111111';
    const insert = trackerEntryToApplicationInsert(userId, DEFAULT_TRACKER[0]);
    expect(insert.userId).toBe(userId);
    expect(insert.opportunityId).toBeNull(); // 'j1' is non-UUID local seed id
    expect(insert.timeline).toHaveLength(1);

    const withUuid = trackerEntryToApplicationInsert(userId, {
      ...DEFAULT_TRACKER[0],
      jobId: '22222222-2222-2222-2222-222222222222',
    });
    expect(withUuid.opportunityId).toBe('22222222-2222-2222-2222-222222222222');
  });

  it('appends timeline events immutably and round-trips rows', () => {
    const timeline = appendTimelineEvent(
      [{ status: 'applied', date: '28 Dec 2026' }],
      'oa',
      '29 Dec 2026',
      'Received HackerRank OA'
    );
    expect(timeline).toHaveLength(2);
    expect(timeline[1].status).toBe('oa');

    const now = new Date('2026-12-29T12:00:00Z');
    const entry = applicationRowToTrackerEntry({
      id: '33333333-3333-3333-3333-333333333333',
      userId: '11111111-1111-1111-1111-111111111111',
      opportunityId: null,
      company: 'FinStack Labs',
      role: 'SDE Intern',
      status: 'oa',
      appliedDate: '28 Dec 2026',
      matchScore: 84,
      selectedProjectIds: ['p1'],
      channel: 'Cold Email',
      jdSnapshot: 'JD text',
      emailSnapshot: 'Email text',
      resumeSummarySnapshot: 'Summary text',
      notes: 'OA due Friday',
      timeline,
      createdAt: now,
      updatedAt: now,
    });
    expect(entry.status).toBe('oa');
    expect(entry.notes).toBe('OA due Friday');
    expect(entry.timeline).toHaveLength(2);
  });

  it('parses numeric CGPA safely and maps MasterProfile round-trip', () => {
    expect(parseNumericCgpa('8.4 / 10')).toBe(8.4);
    expect(parseNumericCgpa('CGPA 9.15')).toBe(9.15);
    expect(parseNumericCgpa('Not provided')).toBeNull();
    expect(parseNumericCgpa('14 / 10')).toBeNull();

    const userId = '11111111-1111-1111-1111-111111111111';
    const insert = profileToDbInsert(userId, DEFAULT_PROFILE);
    expect(insert.cgpaNumeric).toBe(8.4);

    const profile = dbRowsToMasterProfile(
      DEFAULT_PROFILE.name,
      DEFAULT_PROFILE.email,
      {
        userId,
        phone: insert.phone ?? '',
        city: insert.city ?? '',
        college: insert.college ?? '',
        branch: 'CSE',
        batch: insert.batch ?? '2026',
        cgpaDisplay: insert.cgpaDisplay ?? '',
        cgpaNumeric: insert.cgpaNumeric ?? null,
        github: insert.github ?? '',
        linkedin: insert.linkedin ?? '',
        portfolio: '',
        expectedCtc: insert.expectedCtc ?? '',
        notice: insert.notice ?? '',
        skills: insert.skills ?? [],
        updatedAt: new Date(),
      },
      []
    );
    expect(profile.name).toBe(DEFAULT_PROFILE.name);
    expect(profile.cgpa).toBe('8.4 / 10');
    expect(profile.portfolio).toBeUndefined();
  });
});
