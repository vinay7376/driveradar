'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Bell,
  Bookmark,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Zap,
} from 'lucide-react';
import { KNOWN_CITIES } from '@/lib/parser';
import { evaluateEligibility, inferEmploymentType } from '@/lib/eligibility';
import { computeJobMatch, isLikelyBpoTrap } from '@/lib/matcher';
import { isSafeHttpUrl, type JobCategory, type JobOpportunity, type MasterProfile, type TrackerEntry, type VoteKind } from '@/lib/types';
import { AlertsModal } from './AlertsModal';

function formatRelativeAge(iso?: string, fallback?: string): string {
  if (!iso) return fallback ?? 'Live Sync';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return fallback ?? 'Live Sync';
  const diffMs = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return mins <= 1 ? 'Just now' : `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

function getCardSummary(job: JobOpportunity): string {
  const firstWord = job.company.split(/\s+/)[0] ?? job.company;
  const escapedCompany = job.company.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const escapedFirst = firstWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const cleaned = (job.description ?? '')
    .replace(/&lt;[^]*?&gt;/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(
      new RegExp(
        `^(?:who\\s+are\\s+we\\??\\s*|about\\s+(?:the\\s+)?(?:role|company|us|team|${escapedCompany}|${escapedFirst}(?:\\s*\\([^)]{1,30}\\))?)\\s*:?\\s*)`,
        'i'
      ),
      ''
    )
    .trim();
  if (!cleaned || cleaned.length < 25) return '';
  return cleaned.length > 155 ? `${cleaned.slice(0, 152).trim()}…` : cleaned;
}

interface RadarViewProps {
  jobs: JobOpportunity[];
  isLoading?: boolean;
  profile: MasterProfile;
  tracker: TrackerEntry[];
  userVotes: Record<string, VoteKind>;
  initialCityFilter: string;
  onCityFilterChange: (city: string) => void;
  onVote: (jobId: string, kind: VoteKind) => void;
  onSaveJob: (job: JobOpportunity) => void;
  onOpenDetail: (job: JobOpportunity) => void;
  onTailor: (jobId: string) => void;
  onAutofill: (job: JobOpportunity) => void;
  onOpenPaste: () => void;
}

const CATEGORY_TABS: Array<{ key: 'all' | JobCategory; label: string }> = [
  { key: 'all', label: 'All Drives' },
  { key: 'startup', label: 'Early Startups' },
  { key: 'walkin', label: 'Walk-In Drives' },
  { key: 'campus', label: 'Off / On-Campus' },
  { key: 'mnc', label: 'MNC / ATS' },
];

export function RadarView({
  jobs,
  isLoading = false,
  profile,
  tracker,
  userVotes,
  initialCityFilter,
  onCityFilterChange,
  onVote,
  onSaveJob,
  onOpenDetail,
  onTailor,
  onAutofill,
  onOpenPaste,
}: RadarViewProps) {
  const [category, setCategory] = useState<'all' | JobCategory>('all');
  const [search, setSearch] = useState('');
  const [batch, setBatch] = useState('all');
  const [workMode, setWorkMode] = useState<'all' | 'Remote' | 'Hybrid' | 'On-Site'>('all');
  const [freshnessHours, setFreshnessHours] = useState<number>(0);
  const [freshnessCutoffMs, setFreshnessCutoffMs] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<'match' | 'newest'>('newest');
  const [expFilter, setExpFilter] = useState<'all' | 'fresher' | '0-1' | '1-2' | '2-3' | '3+'>('all');
  const [techOnly, setTechOnly] = useState(true);
  const [visibleCount, setVisibleCount] = useState(24);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [showAlerts, setShowAlerts] = useState(false);
  const [semanticScores, setSemanticScores] = useState<Record<string, number> | null>(null);
  const [semanticMode, setSemanticMode] = useState<'gemini-embedding-001' | 'semantic-clusters' | null>(null);
  const [semanticLoading, setSemanticLoading] = useState(false);

  const stats = useMemo(() => {
    const tech = jobs.filter((j) => !isLikelyBpoTrap(j));
    return {
      live: tech.length,
      startups: tech.filter((j) => j.category === 'startup').length,
      walkins: tech.filter((j) => j.category === 'walkin').length,
      savedHours: Math.round(tracker.length * 1.5),
    };
  }, [jobs, tracker.length]);

  const filteredJobs = useMemo(() => {
    const matchesExperience = (job: JobOpportunity): boolean => {
      if (expFilter === 'all') return true;
      const text = `${job.role} ${job.description}`.toLowerCase();
      if (expFilter === 'fresher') {
        return /\b(intern|fresher|new grad|graduate|trainee|entry[\s-]?level|0\s*[-–to]+\s*1\s*(?:yr|year)|no experience)\b/i.test(text);
      }
      if (expFilter === '0-1') {
        return /\b(0\s*[-–to]+\s*1|1\s*\+?\s*(?:yr|year)|intern|fresher|new grad|entry[\s-]?level|junior)\b/i.test(text);
      }
      if (expFilter === '1-2') {
        return /\b(1\s*[-–to]+\s*2|2\s*\+?\s*(?:yr|year)|1\+\s*(?:yr|year)|junior|associate)\b/i.test(text);
      }
      if (expFilter === '2-3') {
        return /\b(2\s*[-–to]+\s*3|3\s*\+?\s*(?:yr|year)|2\+\s*(?:yr|year)|mid[\s-]?level)\b/i.test(text);
      }
      return /\b([3-9]\s*\+?\s*(?:yr|year)|3\s*[-–to]+\s*[45]|4\s*[-–to]+\s*[56]|experienced)\b/i.test(text);
    };

    const q = search.trim().toLowerCase();
    const list = jobs.filter((job) => {
      if (techOnly && isLikelyBpoTrap(job)) return false;
      if (category !== 'all' && job.category !== category) return false;
      if (batch !== 'all' && !job.batch.includes(batch)) return false;
      if (workMode !== 'all' && job.workMode !== workMode) return false;
      if (initialCityFilter !== 'all' && job.city !== initialCityFilter) return false;
      if (!matchesExperience(job)) return false;
      if (freshnessCutoffMs !== null) {
        const ts = Date.parse(job.postedAt ?? '');
        if (Number.isNaN(ts) || ts < freshnessCutoffMs) return false;
      }
      if (q) {
        const hay = `${job.company} ${job.role} ${job.city} ${job.source} ${job.skills.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'newest') {
      return [...list].sort((a, b) => Date.parse(b.postedAt ?? '') - Date.parse(a.postedAt ?? ''));
    }
    return [...list].sort((a, b) => {
      const sa = semanticScores?.[a.id] ?? computeJobMatch(a, profile).score;
      const sb = semanticScores?.[b.id] ?? computeJobMatch(b, profile).score;
      return sb - sa;
    });
  }, [jobs, techOnly, category, batch, workMode, initialCityFilter, expFilter, freshnessCutoffMs, search, sortBy, profile, semanticScores]);

  const handleSemanticMatch = async () => {
    const profileText = [
      profile.skills.length > 0 ? `Skills: ${profile.skills.join(', ')}` : '',
      ...profile.projects.slice(0, 3).map((p) => `${p.name} (${p.stack.join(', ')}): ${p.bullets.join(' ')}`),
    ]
      .filter(Boolean)
      .join(' | ');

    if (profileText.trim().length < 3 || filteredJobs.length === 0) return;
    setSemanticLoading(true);
    try {
      const targetJobs = filteredJobs.slice(0, 40).map((j) => ({
        id: j.id,
        text: `${j.role} at ${j.company}. Skills: ${j.skills.join(', ')}. ${j.description.slice(0, 220)}`,
      }));
      const res = await fetch('/api/semantic-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileText: profileText.slice(0, 2400), jobs: targetJobs }),
      });
      const data = (await res.json().catch(() => null)) as {
        result?: { mode: 'gemini-embedding-001' | 'semantic-clusters'; scores: Record<string, number> };
      } | null;
      if (res.ok && data?.result) {
        setSemanticScores(data.result.scores);
        setSemanticMode(data.result.mode);
        setSortBy('match');
      }
    } finally {
      setSemanticLoading(false);
    }
  };

  const visibleJobs = useMemo(
    () => filteredJobs.slice(0, visibleCount),
    [filteredJobs, visibleCount]
  );

  return (
    <div className="space-y-5">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="card-3d rounded-2xl p-4 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-[var(--fg-subtle)]">Verified Tech Live</div>
            <div className="text-2xl font-bold font-mono tabular-nums mt-0.5">{stats.live}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
        <div className="card-3d rounded-2xl p-4 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-[var(--fg-subtle)]">Startups &amp; Growth</div>
            <div className="text-2xl font-bold font-mono tabular-nums mt-0.5 text-[var(--chart-2)]">{stats.startups}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-[var(--chart-2)] flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
        </div>
        <div className="card-3d rounded-2xl p-4 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-[var(--fg-subtle)]">Walk-In Drives</div>
            <div className="text-2xl font-bold font-mono tabular-nums mt-0.5 text-[var(--success)]">{stats.walkins}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-[var(--success)] flex items-center justify-center shrink-0">
            <MapPin className="w-5 h-5" />
          </div>
        </div>
        <div className="card-3d rounded-2xl p-4 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-[var(--fg-subtle)]">Est. Time Saved</div>
            <div className="text-2xl font-bold font-mono tabular-nums mt-0.5 text-[var(--brand)]">{stats.savedHours}h</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-[var(--warning)] flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Category Tabs + Mobile Filter Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {CATEGORY_TABS.map((tab) => {
            const active = category === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setCategory(tab.key)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition ${
                  active
                    ? 'bg-[var(--brand)] text-[var(--brand-fg)] border-[var(--brand)]'
                    : 'bg-[var(--surface)] text-[var(--fg-muted)] border-[var(--border)] hover:bg-[var(--surface-muted)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => void handleSemanticMatch()}
            disabled={semanticLoading || (profile.skills.length === 0 && profile.projects.length === 0)}
            title={
              profile.skills.length === 0 && profile.projects.length === 0
                ? 'Add skills or a project in Master Profile first'
                : 'Rank top roles using Gemini Embeddings (React ↔ Next.js, Postgres ↔ SQL)'
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--brand)] bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] text-xs font-semibold whitespace-nowrap transition disabled:opacity-50"
          >
            <Sparkles className={`w-3.5 h-3.5 ${semanticLoading ? 'animate-pulse' : ''}`} />
            {semanticLoading
              ? 'Embedding...'
              : semanticMode === 'gemini-embedding-001'
                ? 'AI Ranked'
                : semanticMode === 'semantic-clusters'
                  ? 'Smart Ranked'
                  : 'AI Rank'}
          </button>
          <button
            onClick={() => setShowAlerts(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--brand)]/40 bg-[var(--brand-soft)]/30 hover:bg-[var(--brand-soft)]/60 text-xs font-semibold text-[var(--brand)] whitespace-nowrap transition"
          >
            <Bell className="w-3.5 h-3.5" />
            Alerts / Digest
          </button>
          <Link
            href="/roles"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] text-xs font-medium whitespace-nowrap transition"
          >
            Roles
          </Link>
          <Link
            href="/companies"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] text-xs font-medium whitespace-nowrap transition"
          >
            <Building2 className="w-3.5 h-3.5 text-[var(--brand)]" />
            Companies
          </Link>
          <button
            onClick={() => setShowMobileFilters((v) => !v)}
            className="sm:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filters
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div
        className={`${showMobileFilters ? 'flex' : 'hidden sm:flex'} card-elevated rounded-2xl flex-wrap items-center gap-2 p-3 sm:p-3.5 bg-[var(--surface)]/95`}
      >
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-[var(--fg-subtle)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search company, role, skill..."
            className="w-full h-9 pl-9 pr-8 rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] hover:border-[var(--border-strong)] text-xs text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:outline-none focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20 transition"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full hover:bg-[var(--border)] flex items-center justify-center text-[var(--fg-subtle)] hover:text-[var(--fg)] transition"
            >
              ×
            </button>
          )}
        </div>
        <select
          value={batch}
          onChange={(e) => setBatch(e.target.value)}
          className="dr-select min-w-[118px]"
        >
          <option value="all">All Batches</option>
          <option value="2026">2026 Batch</option>
          <option value="2027">2027 Batch</option>
          <option value="2025">2025 Batch</option>
        </select>
        <select
          value={expFilter}
          onChange={(e) => {
            setExpFilter(e.target.value as 'all' | 'fresher' | '0-1' | '1-2' | '2-3' | '3+');
            setVisibleCount(24);
          }}
          className="dr-select min-w-[122px]"
        >
          <option value="all">All Exp</option>
          <option value="fresher">Fresher / Intern</option>
          <option value="0-1">0–1 yr</option>
          <option value="1-2">1–2 yrs</option>
          <option value="2-3">2–3 yrs</option>
          <option value="3+">3–4+ yrs</option>
        </select>
        <select
          value={initialCityFilter}
          onChange={(e) => onCityFilterChange(e.target.value)}
          className="dr-select min-w-[116px]"
        >
          <option value="all">All Cities</option>
          {KNOWN_CITIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={workMode}
          onChange={(e) => setWorkMode(e.target.value as 'all' | 'Remote' | 'Hybrid' | 'On-Site')}
          className="dr-select min-w-[112px]"
        >
          <option value="all">All Modes</option>
          <option value="Remote">Remote</option>
          <option value="Hybrid">Hybrid</option>
          <option value="On-Site">On-Site</option>
        </select>
        <select
          value={freshnessHours}
          onChange={(e) => {
            const hrs = Number(e.target.value);
            setFreshnessHours(hrs);
            setFreshnessCutoffMs(hrs > 0 ? Date.now() - hrs * 60 * 60 * 1000 : null);
            setVisibleCount(24);
          }}
          className="dr-select min-w-[114px]"
        >
          <option value={0}>Any Time</option>
          <option value={1}>Last 1 hour</option>
          <option value={24}>Last 24 hours</option>
          <option value={168}>Last 7 days</option>
          <option value={720}>Last 30 days</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'match' | 'newest')}
          className="dr-select min-w-[100px]"
        >
          <option value="newest">Newest</option>
          <option value="match">Match</option>
        </select>
        <button
          type="button"
          onClick={() => setTechOnly((v) => !v)}
          aria-pressed={techOnly}
          className={`h-9 inline-flex items-center gap-1.5 px-3 rounded-xl border text-xs font-semibold cursor-pointer select-none whitespace-nowrap transition ${
            techOnly
              ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] border-[var(--brand)]/35 shadow-sm'
              : 'bg-[var(--surface-muted)] text-[var(--fg-muted)] border-[var(--border)] hover:border-[var(--border-strong)]'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full transition ${
              techOnly ? 'bg-[var(--brand)]' : 'bg-[var(--fg-subtle)]/50'
            }`}
          />
          <span>Tech-Only</span>
        </button>
        {(search || batch !== 'all' || expFilter !== 'all' || initialCityFilter !== 'all' || workMode !== 'all' || freshnessHours !== 0 || category !== 'all') && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setBatch('all');
              setExpFilter('all');
              onCityFilterChange('all');
              setWorkMode('all');
              setFreshnessHours(0);
              setFreshnessCutoffMs(null);
              setCategory('all');
              setVisibleCount(24);
            }}
            className="h-9 px-2.5 rounded-xl text-xs font-medium text-[var(--fg-subtle)] hover:text-[var(--danger)] hover:bg-red-500/10 transition whitespace-nowrap"
          >
            Clear
          </button>
        )}
      </div>

      {/* Results count bar */}
      <div className="flex items-center justify-between text-xs text-[var(--fg-subtle)] px-1">
        <span>
          {isLoading && filteredJobs.length === 0 ? (
            'Syncing verified live roles from 77 live verified sources…'
          ) : (
            <>
              Showing <strong className="text-[var(--fg)] font-mono tabular-nums">{filteredJobs.length}</strong> live verified{' '}
              {filteredJobs.length === 1 ? 'role' : 'roles'}
              {initialCityFilter !== 'all' ? ` in ${initialCityFilter}` : ''}
              {workMode !== 'all' ? ` · ${workMode}` : ''}
            </>
          )}
        </span>
        <span className="inline-flex items-center gap-1 text-[var(--success)] font-medium">
          <ShieldCheck className="w-3.5 h-3.5" />
          Direct ATS links · No ghost jobs
        </span>
      </div>

      {/* Job Cards Grid */}
      {isLoading && filteredJobs.length === 0 ? (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5" aria-busy="true" aria-label="Loading live opportunities">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="card-3d rounded-2xl p-5 space-y-3 animate-pulse">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-[var(--surface-muted)] shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-2/3 rounded bg-[var(--surface-muted)]" />
                  <div className="h-3 w-1/2 rounded bg-[var(--surface-muted)]" />
                </div>
                <div className="h-6 w-10 rounded bg-[var(--surface-muted)]" />
              </div>
              <div className="flex gap-2">
                <div className="h-5 w-20 rounded-full bg-[var(--surface-muted)]" />
                <div className="h-5 w-24 rounded-full bg-[var(--surface-muted)]" />
                <div className="h-5 w-16 rounded-full bg-[var(--surface-muted)]" />
              </div>
              <div className="h-3 w-full rounded bg-[var(--surface-muted)]" />
              <div className="h-3 w-4/5 rounded bg-[var(--surface-muted)]" />
            </div>
          ))}
        </div>
      ) : filteredJobs.length === 0 ? (
        <div className="p-10 text-center rounded-xl bg-[var(--surface)] border border-[var(--border)] space-y-2">
          <div className="text-sm font-semibold">No matching drives found</div>
          <p className="text-xs text-[var(--fg-subtle)]">
            Clear your filters or paste a live JD / WhatsApp drive message directly into DriveRadar.
          </p>
          <button
            onClick={onOpenPaste}
            className="mt-2 px-3.5 py-1.5 rounded-lg bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-semibold"
          >
            + Paste JD / Message
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
          {visibleJobs.map((job) => {
            const match = computeJobMatch(job, profile);
            const eligibility = evaluateEligibility(job, profile);
            const empType = inferEmploymentType(job);
            const isBpo = isLikelyBpoTrap(job);
            const isTracked = tracker.some((t) => t.jobId === job.id);
            const myVote = userVotes[job.id];
            const summary = getCardSummary(job);
            const freshness = formatRelativeAge(job.postedAt, job.postedAgo);
            const initials = job.company
              .split(' ')
              .slice(0, 2)
              .map((w) => w[0])
              .join('')
              .toUpperCase();

            return (
              <article
                key={job.id}
                className="card-3d rounded-2xl p-4 sm:p-5 flex flex-col gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[var(--surface-muted)] border border-[var(--border)] flex items-center justify-center font-bold text-xs shrink-0 text-[var(--fg)]">
                    {initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <button
                          onClick={() => onOpenDetail(job)}
                          className="text-left text-sm font-semibold leading-snug hover:text-[var(--brand)] transition truncate block w-full"
                        >
                          {job.role}
                        </button>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--fg-subtle)] mt-0.5">
                          <span className="font-medium text-[var(--fg-muted)] inline-flex items-center gap-1">
                            <Building2 className="w-3 h-3" />
                            {job.company}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {job.city === job.workMode ? job.city : `${job.city} (${job.workMode})`}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {freshness}
                          </span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        {(() => {
                          const aiScore = semanticScores?.[job.id];
                          const displayScore = aiScore ?? match.score;
                          return (
                            <>
                              <div
                                className={`text-sm font-bold font-mono tabular-nums ${
                                  displayScore >= 75
                                    ? 'text-[var(--success)]'
                                    : displayScore >= 55
                                      ? 'text-[var(--warning)]'
                                      : 'text-[var(--fg-subtle)]'
                                }`}
                              >
                                {displayScore}%
                              </div>
                              <div className={`text-[10.5px] leading-none ${aiScore !== undefined ? 'text-[var(--brand)] font-semibold' : 'text-[var(--fg-subtle)]'}`}>
                                {aiScore !== undefined ? 'AI match' : 'match'}
                              </div>
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Badges */}
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium bg-emerald-500/10 text-[var(--success)]">
                    <ShieldCheck className="w-3 h-3" />
                    {job.source}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full font-medium ${
                      job.category === 'walkin'
                        ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-fg)]'
                        : 'bg-[var(--surface-muted)] text-[var(--fg-muted)]'
                    }`}
                  >
                    {job.category === 'walkin'
                      ? 'Walk-In Drive'
                      : job.category === 'startup'
                        ? `Startup · ${job.teamSize ?? 'Growth'}`
                        : job.category === 'campus'
                          ? 'Off-Campus / Intern'
                          : 'Product / MNC'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full border border-[var(--border)] text-[var(--fg-muted)]">
                    {empType === 'internship' ? 'Internship' : 'Full-Time'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full border border-[var(--border)] font-mono tabular-nums">
                    {job.ctc}
                  </span>
                  <span className="px-2 py-0.5 rounded-full border border-[var(--border)] text-[var(--fg-muted)]">
                    Batch {job.batch.join('/')}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full font-medium ${
                      eligibility.status === 'eligible'
                        ? 'bg-[var(--success)]/12 text-[var(--success)]'
                        : eligibility.status === 'check'
                          ? 'bg-[var(--warning)]/12 text-[var(--warning)]'
                          : 'bg-[var(--danger)]/12 text-[var(--danger)]'
                    }`}
                    title={eligibility.reasons.join(' · ') || 'Meets batch & cutoff criteria'}
                  >
                    {eligibility.status === 'eligible'
                      ? 'Eligible'
                      : eligibility.status === 'check'
                        ? 'Check Cutoff'
                        : 'Not Eligible'}
                  </span>
                </div>

                {/* Scannable summary */}
                {summary && (
                  <p className="text-xs leading-relaxed text-[var(--fg-muted)] line-clamp-2">
                    {summary}
                  </p>
                )}

                {/* Trap warning */}
                {isBpo && (
                  <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-[var(--danger)]/40 bg-[var(--danger)]/5 text-xs text-[var(--danger)] font-medium">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    Flagged by community as likely Non-Tech / BPO / Voice process ({job.votes.bpo} reports)
                  </div>
                )}

                {/* Walk-in or Startup extra context */}
                {job.category === 'walkin' && (
                  <div className="px-3 py-2 rounded-lg bg-[var(--surface-muted)] text-xs space-y-0.5">
                    <div>
                      <span className="font-semibold">When:</span> {job.driveDate ?? 'Check details'}
                    </div>
                    <div className="truncate">
                      <span className="font-semibold">Venue:</span> {job.venue ?? job.city}
                    </div>
                  </div>
                )}
                {job.category === 'startup' && (
                  <div className="px-3 py-2 rounded-lg bg-[var(--surface-muted)] text-xs flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <span className="font-semibold">Stage:</span> {job.stage ?? 'Actively Hiring'} · Direct ATS Portal
                    </span>
                    {job.founderEmail && (
                      <span className="font-mono text-[var(--fg-subtle)]">{job.founderEmail}</span>
                    )}
                  </div>
                )}

                {/* Skills row */}
                <div className="flex flex-wrap gap-1.5">
                  {job.skills.slice(0, 5).map((skill) => {
                    const matched = match.matched.includes(skill);
                    return (
                      <span
                        key={skill}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs ${
                          matched
                            ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] font-medium'
                            : 'border border-[var(--border)] text-[var(--fg-subtle)]'
                        }`}
                      >
                        {matched && <CheckCircle2 className="w-3 h-3" />}
                        {skill}
                      </span>
                    );
                  })}
                </div>

                {/* Footer: Community Voting + Actions */}
                <div className="pt-2.5 mt-auto border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1 text-xs">
                    {(['active', 'oa', 'bpo', 'closed'] as const).map((kind) => {
                      const label =
                        kind === 'active' ? 'Active' : kind === 'oa' ? 'OA' : kind === 'bpo' ? 'Trap' : 'Closed';
                      const active = myVote === kind;
                      return (
                        <button
                          key={kind}
                          onClick={() => onVote(job.id, kind)}
                          className={`px-2 py-1 rounded-md border font-mono tabular-nums transition ${
                            active
                              ? kind === 'bpo' || kind === 'closed'
                                ? 'border-[var(--danger)] text-[var(--danger)] bg-[var(--danger)]/10'
                                : 'border-[var(--brand)] text-[var(--brand)] bg-[var(--brand-soft)]/50'
                              : 'border-[var(--border)] text-[var(--fg-subtle)] hover:bg-[var(--surface-muted)]'
                          }`}
                        >
                          {label} {job.votes[kind]}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      onClick={() => onSaveJob(job)}
                      className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-xs font-medium transition ${
                        isTracked
                          ? 'border-[var(--brand)] text-[var(--brand)] bg-[var(--brand-soft)]/40'
                          : 'border-[var(--border)] hover:bg-[var(--surface-muted)]'
                      }`}
                      title={isTracked ? 'Already in Tracker' : 'Save to Tracker'}
                    >
                      <Bookmark className="w-3 h-3" />
                      {isTracked ? 'Saved' : 'Save'}
                    </button>
                    {job.applyUrl && isSafeHttpUrl(job.applyUrl) && (
                      <a
                        href={job.applyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--brand)] text-[var(--brand)] hover:bg-[var(--brand-soft)]/40 text-xs font-semibold transition"
                      >
                        Apply
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    <button
                      onClick={() => onTailor(job.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] text-xs font-semibold transition"
                    >
                      <Sparkles className="w-3 h-3" />
                      Tailor
                    </button>
                    <button
                      onClick={() => onAutofill(job)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)] text-xs font-medium transition"
                    >
                      <Zap className="w-3 h-3" />
                      Fill
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!isLoading && filteredJobs.length > visibleCount && (
        <div className="flex flex-col items-center gap-1.5 pt-1 pb-2">
          <button
            type="button"
            onClick={() => setVisibleCount((c) => c + 24)}
            className="px-5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--brand)] hover:text-[var(--brand)] text-xs font-semibold shadow-sm transition"
          >
            Load 24 more roles ({filteredJobs.length - visibleCount} remaining)
          </button>
          <div className="text-[11px] text-[var(--fg-subtle)]">
            Showing {visibleJobs.length} of {filteredJobs.length} for faster scrolling
          </div>
        </div>
      )}

      <AlertsModal
        open={showAlerts}
        onClose={() => setShowAlerts(false)}
        jobs={jobs}
        onToast={() => undefined}
      />
    </div>
  );
}
