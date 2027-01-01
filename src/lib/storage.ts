import { DEFAULT_CHECKLIST, DEFAULT_JOBS, DEFAULT_PROFILE, DEFAULT_TRACKER } from './data';
import type { AppState, JobOpportunity, MasterProfile, PrepItem, TrackerEntry } from './types';

export const STORAGE_KEY = 'driveradar_app_state_v1';

const DEMO_JOB_IDS = new Set(DEFAULT_JOBS.map((j) => j.id));
const DEMO_TRACKER_IDS = new Set(DEFAULT_TRACKER.map((t) => t.id));
const DEMO_CHECKLIST_IDS = new Set(DEFAULT_CHECKLIST.map((c) => c.id));

/**
 * Clean blank-slate profile so guests never see fake sample candidate details.
 */
export function createEmptyProfile(): MasterProfile {
  return {
    name: '',
    email: '',
    phone: '',
    city: '',
    college: '',
    batch: '2026',
    cgpa: '',
    github: '',
    linkedin: '',
    portfolio: '',
    expectedCtc: '',
    notice: '',
    skills: [],
    projects: [],
  };
}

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

function filterRealTrackerOnly(entries: TrackerEntry[]): TrackerEntry[] {
  return entries.filter((entry) => !DEMO_TRACKER_IDS.has(entry.id));
}

function filterRealChecklistOnly(items: PrepItem[]): PrepItem[] {
  return items.filter((item) => !DEMO_CHECKLIST_IDS.has(item.id));
}

function isLegacyDemoProfile(profile: MasterProfile): boolean {
  return profile.email === DEFAULT_PROFILE.email && profile.name === DEFAULT_PROFILE.name;
}

export function createInitialState(): AppState {
  return {
    profile: createEmptyProfile(),
    jobs: [],
    tracker: [],
    checklist: [],
    userVotes: {},
  };
}

/**
 * Browser-local persistence driver. Live jobs are always hydrated from
 * PostgreSQL (/api/v1/opportunities) and public ATS boards (/api/ats-sync).
 * Legacy demo fixture records are stripped automatically on read.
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
      profile: isLegacyDemoProfile(parsed.profile) ? createEmptyProfile() : parsed.profile,
      jobs: filterRealJobsOnly(parsed.jobs),
      tracker: filterRealTrackerOnly(parsed.tracker),
      checklist: Array.isArray(parsed.checklist) ? filterRealChecklistOnly(parsed.checklist) : [],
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
