import { DEFAULT_CHECKLIST, DEFAULT_JOBS, DEFAULT_PROFILE, DEFAULT_TRACKER } from './data';
import type { AppState, JobOpportunity } from './types';

export const STORAGE_KEY = 'driveradar_app_state_v1';

const DEMO_JOB_IDS = new Set(DEFAULT_JOBS.map((j) => j.id));

/**
 * Strips legacy demo fixture jobs while preserving real live ATS/Postgres jobs
 * and any user-parsed/founder-submitted opportunities.
 */
export function filterRealJobsOnly(jobs: JobOpportunity[]): JobOpportunity[] {
  return jobs.filter((job) => {
    if (job.externalKey && job.externalKey.trim().length > 0) return true;
    return !DEMO_JOB_IDS.has(job.id);
  });
}

export function createInitialState(): AppState {
  return {
    profile: structuredClone(DEFAULT_PROFILE),
    jobs: [],
    tracker: structuredClone(DEFAULT_TRACKER),
    checklist: structuredClone(DEFAULT_CHECKLIST),
    userVotes: {},
  };
}

/**
 * Browser-local persistence driver. Live jobs are always hydrated from
 * PostgreSQL (/api/v1/opportunities) and public ATS boards (/api/ats-sync).
 */
export function loadAppState(): AppState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed.profile || !Array.isArray(parsed.jobs) || !Array.isArray(parsed.tracker)) {
      return createInitialState();
    }
    return {
      profile: parsed.profile,
      jobs: filterRealJobsOnly(parsed.jobs),
      tracker: parsed.tracker,
      checklist: Array.isArray(parsed.checklist) ? parsed.checklist : structuredClone(DEFAULT_CHECKLIST),
      userVotes: parsed.userVotes ?? {},
    };
  } catch {
    return createInitialState();
  }
}

export function saveAppState(state: AppState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetAppState(): AppState {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(STORAGE_KEY);
  }
  return createInitialState();
}
