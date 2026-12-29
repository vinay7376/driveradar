import { CITY_HUBS, DEFAULT_JOBS } from './data';
import type { CityHub, JobOpportunity } from './types';

export function cityToSlug(city: string): string {
  return city
    .toLowerCase()
    .replace(/\s*\/\s*/g, '-')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getAllCitySlugs(): string[] {
  return CITY_HUBS.map((hub) => cityToSlug(hub.city));
}

export function findCityBySlug(slug: string): CityHub | undefined {
  const normalized = slug.trim().toLowerCase();
  return CITY_HUBS.find((hub) => cityToSlug(hub.city) === normalized);
}

export function getJobsForCity(cityName: string): {
  techJobs: JobOpportunity[];
  flaggedNonTech: JobOpportunity[];
} {
  const target = cityName.toLowerCase();
  const matching = DEFAULT_JOBS.filter(
    (job) => job.city.toLowerCase() === target || job.city.toLowerCase() === 'remote'
  );
  return {
    techJobs: matching.filter((j) => j.isTech),
    flaggedNonTech: matching.filter((j) => !j.isTech),
  };
}

export function getWalkInDrives(): {
  techWalkIns: JobOpportunity[];
  flaggedWalkIns: JobOpportunity[];
} {
  const walkIns = DEFAULT_JOBS.filter((j) => j.category === 'walkin');
  return {
    techWalkIns: walkIns.filter((j) => j.isTech),
    flaggedWalkIns: walkIns.filter((j) => !j.isTech),
  };
}
