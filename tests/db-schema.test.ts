import { describe, expect, it } from 'vitest';
import { getDb, isDatabaseConfigured } from '@/db';
import {
  jobCategoryEnum,
  trackerStatusEnum,
  voteKindEnum,
  workModeEnum,
} from '@/db/schema';
import {
  JobCategorySchema,
  TrackerStatusSchema,
  VoteKindSchema,
  WorkModeSchema,
} from '@/lib/types';

describe('PostgreSQL Drizzle schema alignment with Zod domain types', () => {
  it('keeps pgEnum values 1:1 aligned with Zod schemas', () => {
    expect(jobCategoryEnum.enumValues).toEqual(JobCategorySchema.options);
    expect(workModeEnum.enumValues).toEqual(WorkModeSchema.options);
    expect(trackerStatusEnum.enumValues).toEqual(TrackerStatusSchema.options);
    expect(voteKindEnum.enumValues).toEqual(VoteKindSchema.options);
  });

  it('guards getDb() gracefully when DATABASE_URL is unset', () => {
    const prev = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    try {
      expect(isDatabaseConfigured()).toBe(false);
      expect(() => getDb()).toThrow(/DATABASE_URL/i);
    } finally {
      if (prev !== undefined) process.env.DATABASE_URL = prev;
    }
  });
});
