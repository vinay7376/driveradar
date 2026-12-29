import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Briefcase, Building2, MapPin, ShieldAlert, TrendingUp } from 'lucide-react';
import { CITY_HUBS } from '@/lib/data';
import { cityToSlug, findCityBySlug, getAllCitySlugs, getJobsForCity } from '@/lib/seo-cities';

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
    description: `Explore fresher software engineering jobs, early-stage startups, walk-in drives, top skills (${hub.topSkills.join(', ')}), and avg CTC (${hub.avgCtc}) in ${hub.city}.`,
  };
}

export default async function CityHubPage({ params }: CityPageProps) {
  const { slug } = await params;
  const hub = findCityBySlug(slug);
  if (!hub) notFound();

  const { techJobs, flaggedNonTech } = getJobsForCity(hub.city);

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
          <Link href="/walk-ins" className="text-xs font-semibold text-[var(--brand)] hover:underline">
            All India Walk-In Drives →
          </Link>
        </div>

        <header className="space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand)]">
            <MapPin className="w-3.5 h-3.5" />
            City Hiring Hub
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Fresher Tech Jobs & Walk-Ins in {hub.city}
          </h1>
          <p className="text-sm text-[var(--fg-muted)] max-w-2xl">
            Market snapshot for B.Tech / CS freshers targeting {hub.city}. Includes early-stage
            startups, campus/off-campus roles, tech walk-ins, and remote-friendly openings.
          </p>
        </header>

        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4">
            <div className="text-xs text-[var(--fg-subtle)] inline-flex items-center gap-1">
              <Briefcase className="w-3.5 h-3.5" /> Est. Active Roles
            </div>
            <div className="text-xl font-bold font-mono mt-1">{hub.roles}</div>
          </div>
          <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4">
            <div className="text-xs text-[var(--fg-subtle)] inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" /> Walk-In Drives
            </div>
            <div className="text-xl font-bold font-mono mt-1">{hub.walkins}</div>
          </div>
          <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4">
            <div className="text-xs text-[var(--fg-subtle)] inline-flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5" /> Early Startups
            </div>
            <div className="text-xl font-bold font-mono mt-1">{hub.startups}</div>
          </div>
          <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4">
            <div className="text-xs text-[var(--fg-subtle)] inline-flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" /> Avg Fresher CTC
            </div>
            <div className="text-xl font-bold font-mono mt-1">{hub.avgCtc}</div>
          </div>
        </section>

        <section className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-2">
          <h2 className="text-sm font-semibold">Most Requested Skills in {hub.city}</h2>
          <div className="flex flex-wrap gap-2">
            {hub.topSkills.map((skill) => (
              <span
                key={skill}
                className="px-2.5 py-1 rounded-full bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] text-xs font-mono font-semibold"
              >
                {skill}
              </span>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--fg-subtle)]">
            Featured Tech Opportunities ({techJobs.length})
          </h2>
          <div className="grid grid-cols-1 gap-3">
            {techJobs.map((job) => (
              <article
                key={job.id}
                className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-2"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-[var(--brand)]">
                      {job.company} · {job.source}
                    </div>
                    <h3 className="text-base font-semibold">{job.role}</h3>
                  </div>
                  <div className="text-right text-xs">
                    <div className="font-mono font-semibold text-sm">{job.ctc}</div>
                    <div className="text-[var(--fg-subtle)]">
                      {job.city} · {job.workMode}
                    </div>
                  </div>
                </div>
                <p className="text-xs text-[var(--fg-muted)] leading-relaxed">{job.description}</p>
                <div className="flex flex-wrap gap-1.5">
                  {job.skills.map((skill) => (
                    <span
                      key={skill}
                      className="px-2 py-0.5 rounded bg-[var(--surface-muted)] border border-[var(--border)] text-[11px] font-mono"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>

        {flaggedNonTech.length > 0 && (
          <section className="rounded-xl bg-[var(--surface)] border border-[var(--danger)]/35 p-4 space-y-1.5 text-xs">
            <div className="font-semibold text-[var(--danger)] inline-flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4" />
              {flaggedNonTech.length} non-tech / BPO trap posting flagged & separated in {hub.city}
            </div>
            <p className="text-[var(--fg-muted)]">
              Community-reported voice/support postings are separated so B.Tech candidates stay focused on core engineering roles.
            </p>
          </section>
        )}

        <footer className="pt-4 border-t border-[var(--border)] space-y-3">
          <div className="text-xs font-semibold">Other India Tech Hubs</div>
          <div className="flex flex-wrap gap-2">
            {CITY_HUBS.filter((c) => c.city !== hub.city).map((other) => (
              <Link
                key={other.city}
                href={`/city/${cityToSlug(other.city)}`}
                className="px-2.5 py-1 rounded-lg bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--brand)] text-xs transition"
              >
                {other.city}
              </Link>
            ))}
          </div>
          <p className="text-xs text-[var(--fg-subtle)]">
            Showing seeded snapshot metrics until live PostgreSQL/cloud aggregation is deployed. Open{' '}
            <Link href="/" className="text-[var(--brand)] hover:underline">
              DriveRadar App
            </Link>{' '}
            to sync 18 live public ATS boards and generate JD-tailored resumes.
          </p>
        </footer>
      </div>
    </main>
  );
}
