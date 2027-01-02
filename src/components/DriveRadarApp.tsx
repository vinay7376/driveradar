'use client';

import { useEffect, useState } from 'react';
import {
  BarChart3,
  Columns3,
  FileText,
  Mail,
  MapPin,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Radar,
  RefreshCw,
  Rocket,
  RotateCcw,
  Sun,
  User,
  X,
  Zap,
} from 'lucide-react';
import { deduplicateJobs } from '@/lib/ats-fetchers';
import {
  fetchCloudBootstrap,
  patchApplicationInCloud,
  pushApplicationToCloud,
  pushProfileToCloud,
} from '@/lib/cloud-sync';
import { computeJobMatch, computeProfileReadiness, isLikelyBpoTrap } from '@/lib/matcher';
import { createInitialState, loadAppState, resetAppState, saveAppState } from '@/lib/storage';
import type { AppState, JobOpportunity, MasterProfile, TrackerEntry, TrackerStatus, VoteKind } from '@/lib/types';
import { AuthModal } from './AuthModal';
import { EmailIntelView } from './EmailIntelView';
import { FounderPostModal } from './FounderPostModal';
import { HeatmapView } from './HeatmapView';
import { AutofillModal, JobDetailModal, SmartPasteModal, SnapshotModal } from './Modals';
import { PrepView } from './PrepView';
import { ProfileView } from './ProfileView';
import { RadarView } from './RadarView';
import { SiteFooter } from './SiteFooter';
import { TailorView } from './TailorView';
import { TrackerView } from './TrackerView';

type ViewKey = 'radar' | 'heatmap' | 'tailor' | 'email' | 'profile' | 'tracker' | 'prep';

const NAV_GROUPS: Array<{
  heading: string;
  items: Array<{ key: ViewKey; label: string; icon: React.ComponentType<{ className?: string }> }>;
}> = [
  {
    heading: 'Discover',
    items: [
      { key: 'radar', label: 'Live Radar', icon: Radar },
      { key: 'heatmap', label: 'City Hiring Map', icon: MapPin },
    ],
  },
  {
    heading: 'Apply & AI',
    items: [
      { key: 'tailor', label: 'Resume Tailor', icon: FileText },
      { key: 'email', label: 'Email Intel', icon: Mail },
    ],
  },
  {
    heading: 'Track & Grow',
    items: [
      { key: 'profile', label: 'Master Profile', icon: User },
      { key: 'tracker', label: 'Tracker', icon: Columns3 },
      { key: 'prep', label: 'Skill Gaps & Prep', icon: BarChart3 },
    ],
  },
];

const VIEW_META: Record<ViewKey, [string, string]> = {
  radar: ['Live Opportunity Radar', 'Verified MNCs, early-stage startups, off-campus & tech walk-in drives.'],
  heatmap: ['City Hiring Heatmap', 'Real OpenStreetMap & Satellite map of Indian fresher tech hubs.'],
  tailor: ['Truthful Resume Tailor', 'Reorders real Master Profile facts to align with JDs — zero hallucination.'],
  email: ['Email Intelligence', 'Extract OA/interview deadlines, safe links, Tracker status & reply drafts.'],
  profile: ['Master Profile Vault', 'Fill once, reuse across portals, cold emails, and private cloud resume vault.'],
  tracker: ['Application Tracker & Snapshots', 'Every card stores the exact JD, resume summary & email you submitted.'],
  prep: ['Skill Gaps & Prep Hub', 'Turn hours saved from form-filling into focused DSA & project prep.'],
};

export function DriveRadarApp() {
  const [state, setState] = useState<AppState>(() => createInitialState());
  const [hydrated, setHydrated] = useState(false);
  const [dark, setDark] = useState(false);
  const [view, setView] = useState<ViewKey>('radar');
  const [cityFilter, setCityFilter] = useState('all');
  const [tailorJobId, setTailorJobId] = useState('');

  const [detailJob, setDetailJob] = useState<JobOpportunity | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [founderPostOpen, setFounderPostOpen] = useState(false);
  const [syncingAts, setSyncingAts] = useState(false);
  const [autofillJob, setAutofillJob] = useState<JobOpportunity | null>(null);
  const [snapshotEntry, setSnapshotEntry] = useState<TrackerEntry | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [cloudAuthed, setCloudAuthed] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setState(loadAppState());
      const savedTheme = window.localStorage.getItem('driveradar_theme_v1');
      if (savedTheme === 'dark') setDark(true);
      const savedCollapsed = window.localStorage.getItem('driveradar_sidebar_collapsed_v1');
      if (savedCollapsed === '1') setSidebarCollapsed(true);
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    let active = true;
    Promise.resolve()
      .then(() => {
        if (active) setSyncingAts(true);
        return fetchCloudBootstrap();
      })
      .then(async (cloud) => {
        if (!active) return;
        if (cloud.authenticated) setCloudAuthed(true);

        let realJobs = cloud.opportunities;
        if (realJobs.length === 0) {
          try {
            const res = await fetch('/api/ats-sync');
            const atsData = (await res.json()) as { liveReachable?: boolean; jobs?: JobOpportunity[] };
            if (atsData.liveReachable && Array.isArray(atsData.jobs) && atsData.jobs.length > 0) {
              realJobs = atsData.jobs;
            }
          } catch {
            // Keep whatever user-parsed jobs are already saved locally
          }
        }

        if (!active) return;
        setState((prev) => {
          const mergedJobs = realJobs.length > 0 ? deduplicateJobs([...realJobs, ...prev.jobs]) : prev.jobs;
          if (mergedJobs.length > 0) {
            setTailorJobId((curr) => (curr && mergedJobs.some((j) => j.id === curr) ? curr : mergedJobs[0].id));
          }
          return {
            ...prev,
            jobs: mergedJobs,
            profile: cloud.profile ?? prev.profile,
            tracker: cloud.applications.length > 0 ? cloud.applications : prev.tracker,
          };
        });
      })
      .finally(() => {
        if (active) setSyncingAts(false);
      });
    return () => {
      active = false;
    };
  }, [hydrated]);

  useEffect(() => {
    if (hydrated) saveAppState(state);
  }, [state, hydrated]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    if (hydrated) {
      window.localStorage.setItem('driveradar_theme_v1', dark ? 'dark' : 'light');
    }
  }, [dark, hydrated]);

  useEffect(() => {
    if (hydrated) {
      window.localStorage.setItem('driveradar_sidebar_collapsed_v1', sidebarCollapsed ? '1' : '0');
    }
  }, [sidebarCollapsed, hydrated]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (mobileNavOpen) setMobileNavOpen(false);
      else if (detailJob) setDetailJob(null);
      else if (pasteOpen) setPasteOpen(false);
      else if (founderPostOpen) setFounderPostOpen(false);
      else if (autofillJob) setAutofillJob(null);
      else if (snapshotEntry) setSnapshotEntry(null);
      else if (authOpen) setAuthOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen, detailJob, pasteOpen, founderPostOpen, autofillJob, snapshotEntry, authOpen]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((curr) => (curr === msg ? null : curr)), 3200);
  };

  const readiness = computeProfileReadiness(state.profile);
  const techJobCount = state.jobs.filter((j) => !isLikelyBpoTrap(j)).length;

  const handleSyncAts = async () => {
    setSyncingAts(true);
    try {
      const res = await fetch('/api/ats-sync');
      const data = (await res.json()) as {
        liveReachable?: boolean;
        boardsChecked?: number;
        boardsHealthy?: number;
        filteredOutSenior?: number;
        syncedCount?: number;
        jobs?: JobOpportunity[];
      };
      if (data.liveReachable && Array.isArray(data.jobs) && data.jobs.length > 0) {
        setState((prev) => {
          const merged = deduplicateJobs([...data.jobs!, ...prev.jobs]);
          return { ...prev, jobs: merged };
        });
        const health = data.boardsChecked ? ` (${data.boardsHealthy}/${data.boardsChecked} boards` : '';
        const filtered = typeof data.filteredOutSenior === 'number' ? `, ${data.filteredOutSenior} senior skipped)` : health ? ')' : '';
        showToast(`Synced ${data.syncedCount ?? data.jobs.length} fresher jobs${health}${filtered}`);
      } else {
        showToast('Public ATS boards offline/blocked in this env — showing local verified feed.');
      }
    } catch {
      showToast('ATS sync unavailable right now — local feed remains active.');
    } finally {
      setSyncingAts(false);
    }
  };

  const handleFounderPublished = (job: JobOpportunity, flaggedNonTech: boolean) => {
    setState((prev) => ({ ...prev, jobs: deduplicateJobs([job, ...prev.jobs]) }));
    setView('radar');
    showToast(
      flaggedNonTech
        ? `Published "${job.company}" — auto-flagged as Non-Tech/BPO for safety.`
        : `Published "${job.company} — ${job.role}" live on Radar!`
    );
  };

  const handleVote = (jobId: string, kind: VoteKind) => {
    setState((prev) => {
      const current = prev.userVotes[jobId];
      const nextVotes = { ...prev.userVotes };
      const nextJobs = prev.jobs.map((job) => {
        if (job.id !== jobId) return job;
        const votes = { ...job.votes };
        if (current === kind) {
          votes[kind] = Math.max(0, votes[kind] - 1);
          delete nextVotes[jobId];
        } else {
          if (current) votes[current] = Math.max(0, votes[current] - 1);
          votes[kind] += 1;
          nextVotes[jobId] = kind;
        }
        return { ...job, votes };
      });
      return { ...prev, jobs: nextJobs, userVotes: nextVotes };
    });
    showToast('Community trust signal updated!');
  };

  const handleAddParsedJob = (job: JobOpportunity, usedFallback: boolean) => {
    setState((prev) => ({ ...prev, jobs: deduplicateJobs([job, ...prev.jobs]) }));
    setView('radar');
    showToast(
      usedFallback
        ? `Parsed "${job.company} — ${job.role}" locally (API fallback).`
        : `Parsed "${job.company} — ${job.role}" via /api/parse!`
    );
  };

  const handleUpdateProfile = (profile: MasterProfile) => {
    setState((prev) => ({ ...prev, profile }));
    if (cloudAuthed) {
      void pushProfileToCloud(profile);
    }
  };

  const handleSaveSnapshot = (entry: TrackerEntry) => {
    const exists = state.tracker.some((t) => t.jobId === entry.jobId);
    setState((prev) => {
      const already = prev.tracker.some((t) => t.jobId === entry.jobId);
      if (already) {
        return {
          ...prev,
          tracker: prev.tracker.map((t) => (t.jobId === entry.jobId ? { ...entry, id: t.id } : t)),
        };
      }
      return { ...prev, tracker: [entry, ...prev.tracker] };
    });
    if (cloudAuthed && !exists) {
      void pushApplicationToCloud(entry).then((saved) => {
        if (!saved) return;
        setState((prev) => ({
          ...prev,
          tracker: prev.tracker.map((t) => (t.id === entry.id ? { ...t, id: saved.id } : t)),
        }));
      });
    }
    showToast(
      exists
        ? `Updated existing Tracker entry for ${entry.company} (no duplicate created).`
        : `Saved snapshot for ${entry.company} in Tracker!`
    );
  };

  const handleMoveStatus = (id: string, status: TrackerStatus) => {
    const today = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    setState((prev) => ({
      ...prev,
      tracker: prev.tracker.map((t) => {
        if (t.id !== id) return t;
        const baseTimeline = t.timeline ?? [{ status: t.status, date: t.date, note: 'Initial status' }];
        return {
          ...t,
          status,
          timeline: [...baseTimeline, { status, date: today }],
        };
      }),
    }));
    if (cloudAuthed) {
      void patchApplicationInCloud(id, { status });
    }
    showToast(`Moved application to "${status.toUpperCase()}"!`);
  };

  const handleUpdateTrackerNote = (id: string, notes: string) => {
    setState((prev) => ({
      ...prev,
      tracker: prev.tracker.map((t) => (t.id === id ? { ...t, notes } : t)),
    }));
    setSnapshotEntry((curr) => (curr && curr.id === id ? { ...curr, notes } : curr));
    if (cloudAuthed) {
      void patchApplicationInCloud(id, { notes });
    }
    showToast('Application notes saved.');
  };

  const handleLearnSkill = (skill: string) => {
    setState((prev) => {
      if (prev.profile.skills.some((s) => s.toLowerCase() === skill.toLowerCase())) return prev;
      return {
        ...prev,
        profile: { ...prev.profile, skills: [...prev.profile.skills, skill] },
      };
    });
    showToast(`"${skill}" moved to Verified Skills Matrix!`);
  };

  const handleAddChecklist = (text: string) => {
    setState((prev) => ({
      ...prev,
      checklist: [{ id: `chk_${Date.now()}`, text, done: false }, ...prev.checklist],
    }));
    showToast('Prep task added!');
  };

  const handleToggleChecklist = (id: string) => {
    setState((prev) => ({
      ...prev,
      checklist: prev.checklist.map((item) => (item.id === id ? { ...item, done: !item.done } : item)),
    }));
  };

  const handleDeleteChecklist = (id: string) => {
    setState((prev) => ({
      ...prev,
      checklist: prev.checklist.filter((item) => item.id !== id),
    }));
    showToast('Prep task removed.');
  };

  const handleReset = () => {
    setState(resetAppState());
    setCityFilter('all');
    showToast('Local cache cleared cleanly.');
  };

  const [title, subtitle] = VIEW_META[view];

  const handleSelectView = (key: ViewKey) => {
    setView(key);
    setMobileNavOpen(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [view]);

  return (
    <div className="min-h-[100dvh] flex flex-col lg:flex-row bg-[var(--bg)] text-[var(--fg)]">
      {/* Mobile / Tablet Drawer Backdrop */}
      {mobileNavOpen && (
        <div
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px] lg:hidden"
          aria-hidden="true"
        />
      )}

      {/* Sidebar (Slide-over drawer on < lg, collapsible icon-rail on lg+) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[82vw] bg-[var(--sidebar)] border-r border-[var(--border)] flex flex-col safe-pt safe-pb transform transition-transform duration-200 ease-out lg:static lg:translate-x-0 lg:sticky lg:top-0 lg:h-[100dvh] lg:shrink-0 lg:transition-[width] lg:duration-200 ${
          mobileNavOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        } ${sidebarCollapsed ? 'lg:w-[72px]' : 'lg:w-64'}`}
      >
        <div
          className={`h-16 shrink-0 px-3.5 border-b border-[var(--border)] flex items-center ${
            sidebarCollapsed ? 'lg:justify-center lg:px-2' : 'justify-between'
          } gap-2`}
        >
          <div className={`flex items-center gap-2.5 min-w-0 ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
            <div className="w-9 h-9 rounded-xl bg-[var(--brand)] text-[var(--brand-fg)] flex items-center justify-center shrink-0 shadow-sm">
              <Radar className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-base leading-tight tracking-tight truncate">DriveRadar</div>
              <div className="text-[11px] text-[var(--fg-subtle)] leading-tight truncate mt-0.5">
                {cloudAuthed ? 'Synced' : 'Live'} · {state.profile.batch || '2026'}
              </div>
            </div>
          </div>

          {/* Desktop Collapse / Expand Toggle Button */}
          <button
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] text-[var(--fg-subtle)] hover:text-[var(--fg)] transition shrink-0"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar to icons'}
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>

          {/* Mobile Drawer Close Button */}
          <button
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)]"
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className={`flex-1 overflow-y-auto no-scrollbar flex flex-col gap-3 p-2.5 ${sidebarCollapsed ? 'lg:px-2 lg:items-center' : ''}`}>
          {NAV_GROUPS.map((group) => (
            <div key={group.heading} className={`flex flex-col gap-0.5 ${sidebarCollapsed ? 'lg:w-full lg:items-center' : ''}`}>
              <div
                className={`px-3 pt-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--fg-subtle)]/80 ${
                  sidebarCollapsed ? 'lg:hidden' : ''
                }`}
              >
                {group.heading}
              </div>
              {group.items.map(({ key, label, icon: Icon }) => {
                const active = view === key;
                const badge = key === 'radar' ? techJobCount : key === 'tracker' ? state.tracker.length : null;
                return (
                  <button
                    key={key}
                    onClick={() => handleSelectView(key)}
                    title={sidebarCollapsed ? `${label}${badge !== null ? ` (${badge})` : ''}` : undefined}
                    aria-label={label}
                    className={`relative flex items-center gap-2.5 rounded-xl text-sm transition shrink-0 min-h-[40px] ${
                      sidebarCollapsed ? 'lg:w-11 lg:h-11 lg:justify-center lg:px-0 px-3 py-2' : 'w-full px-3 py-2'
                    } ${
                      active
                        ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] font-semibold shadow-sm'
                        : 'text-[var(--fg-subtle)] hover:bg-[var(--surface-muted)]/70 hover:text-[var(--fg)]'
                    }`}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full bg-[var(--brand)]"
                      />
                    )}
                    <Icon className="w-4.5 h-4.5 lg:w-4 lg:h-4 shrink-0" />
                    <span className={sidebarCollapsed ? 'lg:hidden truncate' : 'truncate'}>{label}</span>
                    {badge !== null && (
                      <span
                        className={`${
                          sidebarCollapsed
                            ? 'lg:hidden'
                            : ''
                        } ml-auto text-[11px] px-1.5 py-0.5 rounded-md font-mono tabular-nums ${
                          active
                            ? 'bg-[var(--surface)]/80 text-[var(--brand-soft-fg)]'
                            : 'bg-[var(--bg)] border border-[var(--border)] text-[var(--fg-muted)]'
                        }`}
                      >
                        {badge}
                      </span>
                    )}
                    {badge !== null && sidebarCollapsed && (
                      <span
                        aria-hidden="true"
                        className="hidden lg:block absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[var(--brand)]"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className={`mt-auto p-3 border-t border-[var(--border)] space-y-2.5 ${sidebarCollapsed ? 'lg:p-2 lg:flex lg:flex-col lg:items-center' : ''}`}>
          {sidebarCollapsed ? (
            <div className="hidden lg:flex flex-col items-center gap-2">
              <div
                title={`Profile Ready: ${readiness}%`}
                className="w-10 h-10 rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] flex items-center justify-center text-[11px] font-mono font-bold text-[var(--success)] tabular-nums"
              >
                {readiness}%
              </div>
              <button
                onClick={() => state.jobs[0] && setAutofillJob(state.jobs[0])}
                disabled={!state.jobs[0]}
                title="Autofill Preview"
                aria-label="Autofill Preview"
                className="w-10 h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] flex items-center justify-center text-[var(--brand)] transition disabled:opacity-50"
              >
                <Zap className="w-4 h-4" />
              </button>
            </div>
          ) : null}

          <div className={`card-3d p-3.5 rounded-2xl space-y-2.5 ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">Profile Ready</span>
              <span className="font-mono font-bold text-[var(--success)] tabular-nums">{readiness}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--success)] transition-all duration-500"
                style={{ width: `${readiness}%` }}
              />
            </div>
            <button
              onClick={() => {
                setMobileNavOpen(false);
                if (state.jobs[0]) setAutofillJob(state.jobs[0]);
              }}
              disabled={!state.jobs[0]}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 hover:bg-[var(--surface-muted)] text-xs font-semibold transition disabled:opacity-50"
            >
              <Zap className="w-3.5 h-3.5 text-[var(--brand)]" />
              Autofill Preview
            </button>
          </div>
          <div className={`text-[11px] text-[var(--fg-subtle)] px-1 leading-snug ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
            Live Radar · 77 Live Sources · MV3 ext.
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 flex flex-col">
        <header className="glass-header sticky top-0 z-20 safe-pt h-16 shrink-0 px-3 sm:px-5 lg:px-6 border-b border-[var(--border)] flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <button
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] shrink-0"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4.5 h-4.5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base lg:text-lg font-bold leading-tight tracking-tight truncate">{title}</h1>
              <p className="hidden sm:block text-[11px] sm:text-xs text-[var(--fg-subtle)] leading-tight truncate mt-0.5">{subtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={handleSyncAts}
              disabled={syncingAts}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] text-xs font-medium transition disabled:opacity-60"
              title="Sync ATS boards"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingAts ? 'animate-spin' : ''}`} />
              <span className="hidden md:inline">Sync ATS</span>
            </button>
            <button
              onClick={() => setFounderPostOpen(true)}
              className="hidden sm:inline-flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-xl border border-[var(--brand)]/60 text-[var(--brand)] bg-[var(--surface)] hover:bg-[var(--brand-soft)]/50 text-xs font-semibold transition"
            >
              <Rocket className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Founder Post</span>
            </button>
            <button
              onClick={() => setPasteOpen(true)}
              className="inline-flex items-center justify-center gap-1 h-9 px-2.5 sm:px-3 rounded-xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] text-xs font-semibold transition shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Paste JD</span>
            </button>
            <button
              onClick={() => setDark((d) => !d)}
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] transition"
              aria-label="Toggle dark mode"
            >
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setAuthOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] text-xs font-medium transition"
              title="Account"
            >
              <User className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{cloudAuthed ? 'Synced' : 'Account'}</span>
            </button>
            <button
              onClick={handleReset}
              className="hidden sm:inline-flex items-center justify-center gap-1 h-9 px-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] text-xs text-[var(--fg-subtle)] transition"
              title="Clear Local Cache"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Reset</span>
            </button>
          </div>
        </header>

        <div className="p-3 sm:p-5 lg:p-6 pb-24 lg:pb-6 flex-1 min-w-0">
          {view === 'radar' && (
            <RadarView
              jobs={state.jobs}
              isLoading={syncingAts}
              profile={state.profile}
              tracker={state.tracker}
              userVotes={state.userVotes}
              initialCityFilter={cityFilter}
              onCityFilterChange={setCityFilter}
              onVote={handleVote}
              onSaveJob={(job) => {
                const alreadySaved = state.tracker.some(
                  (t) =>
                    t.jobId === job.id ||
                    (t.company.trim().toLowerCase() === job.company.trim().toLowerCase() &&
                      t.role.trim().toLowerCase() === job.role.trim().toLowerCase())
                );
                if (alreadySaved) {
                  showToast(`${job.company} — ${job.role} is already in your Tracker.`);
                  return;
                }
                const entry: TrackerEntry = {
                  id: `t_${Date.now()}`,
                  jobId: job.id,
                  company: job.company,
                  role: job.role,
                  status: 'saved',
                  date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
                  matchScore: computeJobMatch(job, state.profile).score,
                  selectedProjectIds: state.profile.projects.slice(0, 2).map((p) => p.id),
                  channel: 'Saved Bookmark',
                  jdSnapshot: job.description,
                  emailSnapshot: '',
                  resumeSummarySnapshot: '',
                };
                setState((prev) => ({ ...prev, tracker: [entry, ...prev.tracker] }));
                showToast(`Saved "${job.company}" to Tracker!`);
              }}
              onOpenDetail={setDetailJob}
              onTailor={(jobId) => {
                setTailorJobId(jobId);
                setView('tailor');
              }}
              onAutofill={setAutofillJob}
              onOpenPaste={() => setPasteOpen(true)}
            />
          )}

          {view === 'heatmap' && (
            <HeatmapView
              jobs={state.jobs}
              onExploreCity={(city) => {
                setCityFilter(city);
                setView('radar');
              }}
            />
          )}

          {view === 'tailor' && (
            <TailorView
              jobs={state.jobs}
              profile={state.profile}
              selectedJobId={tailorJobId}
              onSelectJobId={setTailorJobId}
              onSaveSnapshot={handleSaveSnapshot}
              onToast={showToast}
            />
          )}

          {view === 'email' && (
            <EmailIntelView
              onSaveToTracker={handleSaveSnapshot}
              onToast={showToast}
            />
          )}

          {view === 'profile' && (
            <ProfileView
              profile={state.profile}
              onUpdateProfile={handleUpdateProfile}
              onOpenAutofillPreview={() => setAutofillJob(state.jobs[0])}
              onExportData={() => {
                const payload = {
                  schemaVersion: 1,
                  exportedAt: new Date().toISOString(),
                  profile: state.profile,
                  tracker: state.tracker,
                  checklist: state.checklist,
                };
                const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `driveradar-export-${new Date().toISOString().slice(0, 10)}.json`;
                a.click();
                URL.revokeObjectURL(url);
                showToast('Exported your profile, tracker & checklist as JSON.');
              }}
              onDeleteAllData={() => {
                if (!window.confirm('Delete all locally stored DriveRadar profile, tracker, and checklist data?')) {
                  return;
                }
                const fresh = resetAppState();
                setState(fresh);
                showToast('All local data cleared and reset to defaults.');
              }}
              onToast={showToast}
            />
          )}

          {view === 'tracker' && (
            <TrackerView
              tracker={state.tracker}
              onMoveStatus={handleMoveStatus}
              onDelete={(id) => {
                setState((prev) => ({ ...prev, tracker: prev.tracker.filter((t) => t.id !== id) }));
                showToast('Removed entry from Tracker.');
              }}
              onOpenSnapshot={setSnapshotEntry}
            />
          )}

          {view === 'prep' && (
            <PrepView
              jobs={state.jobs}
              profile={state.profile}
              tracker={state.tracker}
              checklist={state.checklist}
              onLearnSkill={handleLearnSkill}
              onAddChecklist={handleAddChecklist}
              onToggleChecklist={handleToggleChecklist}
              onDeleteChecklist={handleDeleteChecklist}
            />
          )}
        </div>
        <SiteFooter />
      </main>

      {/* Modals */}
      {detailJob && (
        <JobDetailModal
          job={detailJob}
          profile={state.profile}
          onClose={() => setDetailJob(null)}
          onTailor={(jobId) => {
            setTailorJobId(jobId);
            setView('tailor');
          }}
          onAutofill={setAutofillJob}
        />
      )}
      {pasteOpen && <SmartPasteModal onClose={() => setPasteOpen(false)} onParsed={handleAddParsedJob} />}
      {founderPostOpen && (
        <FounderPostModal onClose={() => setFounderPostOpen(false)} onPublished={handleFounderPublished} />
      )}
      {autofillJob && (
        <AutofillModal
          job={autofillJob}
          profile={state.profile}
          onClose={() => setAutofillJob(null)}
          onSubmitTracked={handleSaveSnapshot}
        />
      )}
      {snapshotEntry && (
        <SnapshotModal
          entry={state.tracker.find((t) => t.id === snapshotEntry.id) ?? snapshotEntry}
          profile={state.profile}
          onUpdateNotes={handleUpdateTrackerNote}
          onClose={() => setSnapshotEntry(null)}
        />
      )}
      {authOpen && (
        <AuthModal
          initialAuthenticated={cloudAuthed}
          onClose={() => setAuthOpen(false)}
          onToast={showToast}
        />
      )}

      {/* Mobile / Tablet Bottom Quick-Nav (iOS safe-area aware) */}
      <nav
        aria-label="Quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 glass-header border-t border-[var(--border)] safe-bottom-nav px-2 pt-1.5"
      >
        <div className="grid grid-cols-5 gap-1">
          {[
            { key: 'radar' as const, label: 'Radar', icon: Radar },
            { key: 'heatmap' as const, label: 'Map', icon: MapPin },
            { key: 'tailor' as const, label: 'Tailor', icon: FileText },
            { key: 'tracker' as const, label: 'Tracker', icon: Columns3 },
          ].map(({ key, label, icon: Icon }) => {
            const active = view === key;
            return (
              <button
                key={key}
                onClick={() => handleSelectView(key)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-medium transition ${
                  active
                    ? 'text-[var(--brand)] bg-[var(--brand-soft)]/70 font-semibold'
                    : 'text-[var(--fg-subtle)] hover:text-[var(--fg)]'
                }`}
              >
                <Icon className="w-4.5 h-4.5" />
                <span>{label}</span>
              </button>
            );
          })}
          <button
            onClick={() => setMobileNavOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-medium text-[var(--fg-subtle)] hover:text-[var(--fg)] transition"
          >
            <Menu className="w-4.5 h-4.5" />
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* Toast */}
      {toastMsg && (
        <div className="fixed bottom-20 lg:bottom-5 right-4 sm:right-5 left-4 sm:left-auto z-[60] px-4 py-2.5 rounded-xl bg-[var(--fg)] text-[var(--bg)] text-xs font-medium shadow-lg text-center sm:text-left">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
