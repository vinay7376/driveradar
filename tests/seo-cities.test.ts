import { describe, expect, it } from 'vitest';
import { cityToSlug, findCityBySlug, getAllCitySlugs, getJobsForCity, getWalkInDrives } from '@/lib/seo-cities';

describe('seo-cities helpers', () => {
  it('converts city names to clean URL slugs and round-trips every hub', () => {
    expect(cityToSlug('Noida / NCR')).toBe('noida-ncr');
    const slugs = getAllCitySlugs();
    expect(slugs).toHaveLength(8);
    for (const slug of slugs) {
      expect(findCityBySlug(slug)).toBeDefined();
    }
    expect(findCityBySlug('unknown-city')).toBeUndefined();
  });

  it('separates tech walk-ins from community-flagged non-tech traps', () => {
    const { techWalkIns, flaggedWalkIns } = getWalkInDrives();
    expect(techWalkIns.length).toBeGreaterThanOrEqual(1);
    expect(flaggedWalkIns.length).toBeGreaterThanOrEqual(1);
    expect(techWalkIns.every((j) => j.isTech)).toBe(true);
    expect(flaggedWalkIns.every((j) => !j.isTech)).toBe(true);
  });

  it('returns tech and flagged opportunities for a city cleanly', () => {
    const chennai = getJobsForCity('Chennai');
    expect(chennai.flaggedNonTech.some((j) => j.company === 'VoiceBridge Global')).toBe(true);
    expect(chennai.techJobs.every((j) => j.isTech)).toBe(true);
  });
});
