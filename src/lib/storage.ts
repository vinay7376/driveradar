import { DEFAULT_CHECKLIST, DEFAULT_JOBS, DEFAULT_PROFILE, DEFAULT_TRACKER } from './data';
import type { AppState } from './types';

export const STORAGE_KEY = 'driveradar_app_state_v1';

export function createInitialState(): AppState {
  return {
    profile: structuredClone(DEFAULT_PROFILE),
    jobs: structuredClone(DEFAULT_JOBS),
    tracker: structuredClone(DEFAULT_TRACKER),
    checklist: structuredClone(DEFAULT_CHECKLIST),
    userVotes: {},
  };
}

/**
 * Local storage repository driver for Sprint 1.
 * Later, swap loadAppState / saveAppState with PostgreSQL (Drizzle) or Firestore API calls
 * without touching UI or domain engines.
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
      jobs: parsed.jobs,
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
