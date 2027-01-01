import type { JobOpportunity, MasterProfile, TrackerEntry, TrackerStatus } from './types';

export interface CloudBootstrapResult {
  authenticated: boolean;
  opportunities: JobOpportunity[];
  profile: MasterProfile | null;
  applications: TrackerEntry[];
}

/**
 * Fetches live opportunities from PostgreSQL (public) and checks if the user
 * has an active Supabase/HMAC session to hydrate profile and tracker state.
 * Fails gracefully so offline/guest localStorage users are never blocked.
 */
export async function fetchCloudBootstrap(
  fetchImpl: typeof fetch = fetch
): Promise<CloudBootstrapResult> {
  const [oppRes, sessionRes] = await Promise.allSettled([
    fetchImpl('/api/v1/opportunities?limit=500'),
    fetchImpl('/api/v1/auth/session'),
  ]);

  let opportunities: JobOpportunity[] = [];
  if (oppRes.status === 'fulfilled' && oppRes.value.ok) {
    try {
      const data = (await oppRes.value.json()) as {
        persistenceMode?: string;
        items?: JobOpportunity[];
      };
      if (data.persistenceMode === 'postgres' && Array.isArray(data.items)) {
        opportunities = data.items;
      }
    } catch {
      opportunities = [];
    }
  }

  let authenticated = false;
  if (sessionRes.status === 'fulfilled' && sessionRes.value.ok) {
    try {
      const sessionData = (await sessionRes.value.json()) as { authenticated?: boolean };
      authenticated = Boolean(sessionData.authenticated);
    } catch {
      authenticated = false;
    }
  }

  if (!authenticated) {
    return { authenticated: false, opportunities, profile: null, applications: [] };
  }

  const [profileRes, appsRes] = await Promise.allSettled([
    fetchImpl('/api/v1/profile'),
    fetchImpl('/api/v1/applications'),
  ]);

  const profileOk = profileRes.status === 'fulfilled' && profileRes.value.ok;
  const appsOk = appsRes.status === 'fulfilled' && appsRes.value.ok;

  let profile: MasterProfile | null = null;
  if (profileOk) {
    try {
      const data = (await profileRes.value.json()) as { profile?: MasterProfile | null };
      profile = data.profile ?? null;
    } catch {
      profile = null;
    }
  }

  let applications: TrackerEntry[] = [];
  if (appsOk) {
    try {
      const data = (await appsRes.value.json()) as { items?: TrackerEntry[] };
      if (Array.isArray(data.items)) applications = data.items;
    } catch {
      applications = [];
    }
  }

  return { authenticated, opportunities, profile, applications };
}

export async function pushProfileToCloud(
  profile: MasterProfile,
  fetchImpl: typeof fetch = fetch
): Promise<boolean> {
  try {
    const res = await fetchImpl('/api/v1/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profile),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function pushApplicationToCloud(
  entry: TrackerEntry,
  fetchImpl: typeof fetch = fetch
): Promise<TrackerEntry | null> {
  try {
    const res = await fetchImpl('/api/v1/applications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { item?: TrackerEntry };
    return data.item ?? null;
  } catch {
    return null;
  }
}

export async function patchApplicationInCloud(
  id: string,
  patch: { status?: TrackerStatus; notes?: string },
  fetchImpl: typeof fetch = fetch
): Promise<boolean> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return false;
  }
  try {
    const res = await fetchImpl(`/api/v1/applications/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    return res.ok;
  } catch {
    return false;
  }
}
