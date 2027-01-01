import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { ArrowLeft, Briefcase, Building2, ExternalLink, MapPin, ShieldCheck, TrendingUp } from 'lucide-react';
import { isDatabaseConfigured } from '@/db';
import { queryActiveOpportunities } from '@/db/repositories/opportunities';
import { CITY_HUBS } from '@/lib/data';
import { cityToSlug, findCityBySlug, getAllCitySlugs } from '@/lib/seo-cities';
import { isSafeHttpUrl, type CityHub, type JobOpportunity } from '@/lib/types';

interface CityPageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return getAllCitySlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: CityPageProps): Promise<Metadata> {
  const { slug } = await params;
  const hub = findCityBySlug(slug);
  if (!hub) {
    return { title: 'City Not Found — DriveRadar' };
  }
  return {
    title: `Fresher Tech Jobs & Walk-Ins in ${hub.city} — DriveRadar`,
    description: `Explore live verified software engineering jobs, startups, and remote-friendly openings for freshers in ${hub.city}.`,
  };
}

function getLiveTopSkills(jobs: JobOpportunity[]): string[] {
  const counts = new Map<string, number>();
  for (const job of jobs) {
    for (const skill of job.skills) {
      counts.set(skill, (counts.get(skill) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([skill]) => skill);
}

async function CityLiveContent({ hub }: { hub: CityHub }) {
  await connection();
  let allJobs: JobOpportunity[] = [];
  let loadError = false;

  if (isDatabaseConfigured()) {
    try {
      const res = await queryActiveOpportunities({ limit: 500, techOnly: true });
      allJobs = res.items;
    } catch {
      loadError = true;
    }
  }

  const target = hub.city.toLowerCase();
  const localJobs = allJobs.filter((j) => j.city.toLowerCase() === target);
  const remoteJobs = allJobs.filter((j) => j.city.toLowerCase() === 'remote');
  const displayJobs = localJobs.length > 0 ? localJobs : remoteJobs.slice(0, 12);
  const walkinCount = localJobs.filter((j) => j.category === 'walkin').length;
  const startupCount = localJobs.filter((j) => j.category === 'startup').length;
  const topSkills = getLiveTopSkills(localJobs.length > 0 ? localJobs : remoteJobs);

  if (loadError) {
    return (
      <div className="p-6 rounded-2xl bg-[var(--surface)] border border-[var(--border)] text-sm text-[var(--fg-muted)]">
        Unable to load live opportunities for {hub.city} right now. Please try again shortly.
      </div>
    );
  }

  return (
    <>
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="card-3d rounded-xl p-4">
          <div className="text-xs text-[var(--fg-subtle)] inline-flex items-center gap-1">
            <Briefcase className="w-3.5 h-3.5" /> Live City Roles
          </div>
          <div className="text-xl font-bold font-mono tabular-nums mt-1">{localJobs.length}</div>
        </div>
        <div className="card-3d rounded-xl p-4">
          <div className="text-xs text-[var(--fg-subtle)] inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5" /> Walk-In Drives
          </div>
          <div className="text-xl font-bold font-mono tabular-nums mt-1">{walkinCount}</div>
        </div>
        <div className="card-3d rounded-xl p-4">
          <div className="text-xs text-[var(--fg-subtle)] inline-flex items-center gap-1">
            <Building2 className="w-3.5 h-3.5" /> Startups Hiring
          </div>
          <div className="text-xl font-bold font-mono tabular-nums mt-1">{startupCount}</div>
        </div>
        <div className="card-3d rounded-xl p-4">
          <div className="text-xs text-[var(--fg-subtle)] inline-flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" /> Est. Market CTC
          </div>
          <div className="text-xl font-bold font-mono mt-1">{hub.avgCtc}</div>
        </div>
      </section>

      {topSkills.length > 0 && (
        <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-2">
          <h2 className="text-sm font-semibold">
            {localJobs.length > 0
              ? `Most Requested Skills in ${hub.city} (Live)`
              : `Top Remote Skills Open to ${hub.city} Candidates`}
          </h2>
          <div className="flex flex-wrap gap-2">
            {topSkills.map((skill) => (
              <span
                key={skill}
                className="px-2.5 py-1 rounded-full bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] text-xs font-mono font-semibold"
              >
                {skill}
              </span>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--fg-subtle)]">
            {localJobs.length > 0
              ? `Verified Tech Roles in ${hub.city} (${localJobs.length})`
              : `0 on-site ${hub.city} roles right now — Showing Remote roles open to India (${remoteJobs.length})`}
          </h2>
        </div>

        {displayJobs.length === 0 ? (
          <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-8 text-center text-sm text-[var(--fg-muted)]">
            No live verified openings synced yet. Open Live Radar and run ATS Sync.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {displayJobs.map((job) => (
              <article
                key={job.id}
                className="card-3d rounded-2xl p-4 space-y-2"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand)]">
                      <span>{job.company}</span>
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-[var(--success)] font-medium">
                        <ShieldCheck className="w-3 h-3" />
                        {job.source}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold mt-0.5">{job.role}</h3>
                  </div>
                  <div className="text-right text-xs">
                    <div className="font-mono font-semibold text-sm">{job.ctc}</div>
                    <div className="text-[var(--fg-subtle)]">
                      {job.city === job.workMode ? job.city : `${job.city} · ${job.workMode}`}
                    </div>
                  </div>
                </div>
                {job.description && (
                  <p className="text-xs text-[var(--fg-muted)] leading-relaxed line-clamp-2">{job.description}</p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap gap-1.5">
                    {job.skills.slice(0, 6).map((skill) => (
                      <span
                        key={skill}
                        className="px-2 py-0.5 rounded bg-[var(--surface-muted)] border border-[var(--border)] text-[11px] font-mono"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                  {job.applyUrl && isSafeHttpUrl(job.applyUrl) && (
                    <a
                      href={job.applyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand)] hover:underline"
                    >
                      Apply on Official Portal
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

export default async function CityHubPage({ params }: CityPageProps) {
  const { slug } = await params;
  const hub = findCityBySlug(slug);
  if (!hub) notFound();

  return (
    <main className="min-h-screen bg-[var(--bg)] text-[var(--fg)]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Live Radar
          </Link>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <Link href="/companies" className="text-[var(--fg-muted)] hover:text-[var(--brand)]">
              Companies
            </Link>
            <Link href="/roles" className="text-[var(--fg-muted)] hover:text-[var(--brand)]">
              Roles
            </Link>
            <Link href="/walk-ins" className="text-[var(--brand)] hover:underline">
              All Walk-Ins →
            </Link>
          </div>
        </div>

        <header className="space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand)]">
            <MapPin className="w-3.5 h-3.5" />
            Live City Hiring Hub
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Fresher Tech Jobs &amp; Walk-Ins in {hub.city}
          </h1>
          <p className="text-sm text-[var(--fg-muted)] max-w-2xl">
            Live verified openings from 62 ATS boards for B.Tech / CS freshers targeting {hub.city}, plus remote roles open across India.
          </p>
        </header>

        <Suspense
          fallback={
            <div className="p-6 rounded-2xl bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--fg-subtle)]">
              Loading live opportunities for {hub.city}...
            </div>
          }
        >
          <CityLiveContent hub={hub} />
        </Suspense>

        <section className="pt-4 border-t border-[var(--border)] space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--fg-subtle)]">
            Explore Other Indian Tech Hubs
          </h2>
          <div className="flex flex-wrap gap-2">
            {CITY_HUBS.map((item) => (
              <Link
                key={item.city}
                href={`/city/${cityToSlug(item.city)}`}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                  item.city === hub.city
                    ? 'bg-[var(--brand)] text-[var(--brand-fg)] border-[var(--brand)]'
                    : 'border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)]'
                }`}
              >
                {item.city}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
