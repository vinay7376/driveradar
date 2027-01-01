import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { ArrowLeft, Calendar, CheckCircle2, ExternalLink, FileText, MapPin, ShieldAlert } from 'lucide-react';
import { isDatabaseConfigured } from '@/db';
import { queryActiveOpportunities } from '@/db/repositories/opportunities';
import { CITY_HUBS } from '@/lib/data';
import { cityToSlug } from '@/lib/seo-cities';
import { isSafeHttpUrl, type JobOpportunity } from '@/lib/types';

export const metadata: Metadata = {
  title: 'Tech Walk-In Drives in India (Freshers 2025/2026/2027) — DriveRadar',
  description:
    'Live tech-only walk-in drives across Bengaluru, Hyderabad, Pune, Noida/NCR, Chennai, Mumbai, Indore & Jaipur with venue, schedule, docs checklist, and BPO-trap flags.',
};

async function WalkInsContent() {
  await connection();
  let allWalkIns: JobOpportunity[] = [];
  let loadError = false;

  if (isDatabaseConfigured()) {
    try {
      const res = await queryActiveOpportunities({ category: 'walkin', techOnly: false, limit: 200 });
      allWalkIns = res.items;
    } catch {
      loadError = true;
    }
  }

  const techWalkIns = allWalkIns.filter((j) => j.isTech);
  const flaggedWalkIns = allWalkIns.filter((j) => !j.isTech);

  if (loadError) {
    return (
      <div className="p-6 rounded-2xl bg-[var(--surface)] border border-[var(--border)] text-sm text-[var(--fg-muted)]">
        Unable to load live walk-in drives right now. Please try again shortly.
      </div>
    );
  }

  return (
    <>
      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--fg-subtle)]">
          Active Tech Walk-In Drives ({techWalkIns.length})
        </h2>
        {techWalkIns.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[var(--surface)] border border-[var(--border)] text-center space-y-2">
            <div className="text-sm font-semibold">No verified walk-in drives live right now</div>
            <p className="text-xs text-[var(--fg-muted)] max-w-md mx-auto">
              ATS boards don&apos;t list physical walk-ins automatically. Browse 300+ live remote &amp; city roles on Live Radar, or paste a verified walk-in notice to share it.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <Link
                href="/"
                className="px-4 py-2 rounded-lg bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-semibold"
              >
                Open Live Radar
              </Link>
              <Link
                href="/roles"
                className="px-4 py-2 rounded-lg border border-[var(--border)] text-xs font-medium hover:bg-[var(--surface-muted)]"
              >
                Browse Roles
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {techWalkIns.map((drive) => (
              <article
                key={drive.id}
                className="card-3d rounded-2xl p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[var(--brand)]">{drive.company}</span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-[var(--success)]">
                        <CheckCircle2 className="w-3 h-3" />
                        Tech Verified
                      </span>
                      <span className="text-xs text-[var(--fg-subtle)]">Batch: {drive.batch.join(', ')}</span>
                    </div>
                    <h3 className="text-lg font-semibold mt-1">{drive.role}</h3>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold font-mono">{drive.ctc}</div>
                    <div className="text-xs text-[var(--fg-subtle)]">{drive.city}</div>
                  </div>
                </div>

                <p className="text-sm text-[var(--fg-muted)] leading-relaxed">{drive.description}</p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs bg-[var(--bg)] border border-[var(--border)] rounded-lg p-3">
                  <div className="flex items-start gap-2">
                    <Calendar className="w-4 h-4 text-[var(--brand)] shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">Schedule</div>
                      <div className="text-[var(--fg-muted)]">{drive.driveDate ?? 'Check posting'}</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-[var(--brand)] shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">Venue</div>
                      <div className="text-[var(--fg-muted)]">{drive.venue ?? drive.city}</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <FileText className="w-4 h-4 text-[var(--brand)] shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">Documents</div>
                      <div className="text-[var(--fg-muted)]">{drive.docs ?? '2 Printed Resumes + Govt ID'}</div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap gap-1.5">
                    {drive.skills.map((skill) => (
                      <span
                        key={skill}
                        className="px-2 py-0.5 rounded-md bg-[var(--surface-muted)] border border-[var(--border)] text-xs font-mono"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-3">
                    {drive.applyUrl && isSafeHttpUrl(drive.applyUrl) && (
                      <a
                        href={drive.applyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand)] hover:underline"
                      >
                        Official Link
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    <Link
                      href={`/city/${cityToSlug(drive.city)}`}
                      className="text-xs font-semibold text-[var(--brand)] hover:underline"
                    >
                      More roles in {drive.city} →
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {flaggedWalkIns.length > 0 && (
        <section className="space-y-3 pt-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--danger)] inline-flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4" />
            Community-Flagged Non-Tech / BPO Traps ({flaggedWalkIns.length})
          </h2>
          <div className="grid grid-cols-1 gap-3">
            {flaggedWalkIns.map((trap) => (
              <div
                key={trap.id}
                className="rounded-xl bg-[var(--surface)] border border-[var(--danger)]/35 p-4 text-sm space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">
                    {trap.company} — {trap.role}
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded bg-[var(--danger)]/10 text-[var(--danger)] font-medium">
                    {trap.votes.bpo} BPO/Trap Votes
                  </span>
                </div>
                <p className="text-xs text-[var(--fg-muted)]">{trap.description}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

export default function WalkInsPage() {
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
          <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-500/10 text-[var(--success)] font-semibold">
            Live Postgres Feed
          </span>
        </div>

        <header className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Tech-Only Walk-In Drives in India
          </h1>
          <p className="text-sm text-[var(--fg-muted)] max-w-2xl">
            Stop wasting a Saturday at voice/BPO traps. DriveRadar lists verified software engineering
            walk-ins with venue details, reporting window, required documents, and community trap alerts.
          </p>
        </header>

        <Suspense
          fallback={
            <div className="p-6 rounded-2xl bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--fg-subtle)]">
              Loading live walk-in drives...
            </div>
          }
        >
          <WalkInsContent />
        </Suspense>

        <section className="pt-4 border-t border-[var(--border)] space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--fg-subtle)]">
            Browse by City Hiring Hub
          </h2>
          <div className="flex flex-wrap gap-2">
            {CITY_HUBS.map((hub) => (
              <Link
                key={hub.city}
                href={`/city/${cityToSlug(hub.city)}`}
                className="px-3 py-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] text-xs font-medium transition"
              >
                {hub.city}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
