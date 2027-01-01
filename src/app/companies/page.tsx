import { Suspense } from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { ArrowLeft, Building2, ExternalLink, MapPin, ShieldCheck } from 'lucide-react';
import { isDatabaseConfigured } from '@/db';
import { queryActiveOpportunities } from '@/db/repositories/opportunities';
import { isSafeHttpUrl, type JobOpportunity } from '@/lib/types';

export const metadata: Metadata = {
  title: 'Hiring Companies Directory — DriveRadar',
  description:
    'Browse verified product companies, Indian unicorns, and remote-first startups actively hiring freshers and early-career engineers right now.',
};

interface CompanySummary {
  company: string;
  source: string;
  roleCount: number;
  cities: string[];
  workModes: string[];
  skills: string[];
  sampleUrl?: string;
  sampleRoles: string[];
}

function groupByCompany(jobs: JobOpportunity[]): CompanySummary[] {
  const map = new Map<string, {
    company: string;
    source: string;
    roleCount: number;
    cities: Set<string>;
    workModes: Set<string>;
    skills: Set<string>;
    sampleUrl?: string;
    sampleRoles: string[];
  }>();

  for (const job of jobs) {
    const key = job.company.toLowerCase();
    let entry = map.get(key);
    if (!entry) {
      entry = {
        company: job.company,
        source: job.source,
        roleCount: 0,
        cities: new Set<string>(),
        workModes: new Set<string>(),
        skills: new Set<string>(),
        sampleUrl: job.applyUrl && isSafeHttpUrl(job.applyUrl) ? job.applyUrl : undefined,
        sampleRoles: [],
      };
      map.set(key, entry);
    }
    entry.roleCount += 1;
    entry.cities.add(job.city);
    entry.workModes.add(job.workMode);
    for (const skill of job.skills.slice(0, 4)) {
      entry.skills.add(skill);
    }
    if (entry.sampleRoles.length < 3) {
      entry.sampleRoles.push(job.role);
    }
    if (!entry.sampleUrl && job.applyUrl && isSafeHttpUrl(job.applyUrl)) {
      entry.sampleUrl = job.applyUrl;
    }
  }

  return [...map.values()]
    .map((entry) => ({
      company: entry.company,
      source: entry.source,
      roleCount: entry.roleCount,
      cities: [...entry.cities].slice(0, 4),
      workModes: [...entry.workModes],
      skills: [...entry.skills].slice(0, 5),
      sampleUrl: entry.sampleUrl,
      sampleRoles: entry.sampleRoles,
    }))
    .sort((a, b) => b.roleCount - a.roleCount || a.company.localeCompare(b.company));
}

async function CompaniesDirectoryContent() {
  await connection();
  let jobs: JobOpportunity[] = [];
  let loadError = false;

  if (isDatabaseConfigured()) {
    try {
      const res = await queryActiveOpportunities({ limit: 500, techOnly: true });
      jobs = res.items;
    } catch {
      loadError = true;
    }
  }

  const companies = groupByCompany(jobs);

  return (
    <>
      <div className="flex items-center gap-3 text-xs justify-end">
        <div className="card-elevated rounded-xl px-4 py-2.5 text-center">
          <div className="font-bold font-mono text-lg tabular-nums">{companies.length}</div>
          <div className="text-[var(--fg-subtle)]">Companies</div>
        </div>
        <div className="card-elevated rounded-xl px-4 py-2.5 text-center">
          <div className="font-bold font-mono text-lg tabular-nums text-[var(--brand)]">{jobs.length}</div>
          <div className="text-[var(--fg-subtle)]">Open Roles</div>
        </div>
      </div>

      {loadError ? (
          <div className="card-elevated rounded-2xl p-8 text-center text-sm text-[var(--fg-muted)]">
            Unable to load live company directory right now. Please try again shortly.
          </div>
        ) : companies.length === 0 ? (
          <div className="card-elevated rounded-2xl p-8 text-center space-y-2">
            <div className="text-sm font-semibold">No live companies synced yet</div>
            <p className="text-xs text-[var(--fg-subtle)]">
              Run ATS Sync from the Live Radar dashboard to populate verified hiring companies.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {companies.map((c) => {
              const initials = c.company
                .split(' ')
                .slice(0, 2)
                .map((w) => w[0])
                .join('')
                .toUpperCase();
              return (
                <article
                  key={c.company}
                  className="card-3d rounded-2xl p-5 flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] flex items-center justify-center font-bold text-xs shrink-0">
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-sm font-bold truncate">{c.company}</h2>
                        <div className="inline-flex items-center gap-1 text-[11px] text-[var(--success)] font-medium">
                          <ShieldCheck className="w-3 h-3" />
                          Verified {c.source}
                        </div>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] text-xs font-bold font-mono tabular-nums shrink-0">
                      {c.roleCount} {c.roleCount === 1 ? 'role' : 'roles'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--fg-subtle)]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {c.cities.join(', ')}
                    </span>
                    {!(c.cities.length === 1 && c.workModes.length === 1 && c.cities[0].toLowerCase() === c.workModes[0].toLowerCase()) && (
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="w-3 h-3" />
                        {c.workModes.join(' / ')}
                      </span>
                    )}
                  </div>

                  <ul className="space-y-1 text-xs text-[var(--fg-muted)] border-t border-[var(--border)] pt-2.5">
                    {c.sampleRoles.map((role, idx) => (
                      <li key={idx} className="truncate">• {role}</li>
                    ))}
                  </ul>

                  <div className="flex flex-wrap gap-1.5 mt-auto">
                    {c.skills.map((skill) => (
                      <span
                        key={skill}
                        className="px-2 py-0.5 rounded border border-[var(--border)] text-[11px] text-[var(--fg-subtle)]"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>

                  {c.sampleUrl && (
                    <a
                      href={c.sampleUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 w-full mt-1 px-3 py-2 rounded-lg border border-[var(--brand)] text-[var(--brand)] hover:bg-[var(--brand-soft)]/40 text-xs font-semibold transition"
                    >
                      View Official Roles
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </article>
              );
            })}
          </div>
        )}
    </>
  );
}

export default function CompaniesPage() {
  return (
    <main className="min-h-screen bg-[var(--bg)] text-[var(--fg)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="space-y-1">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fg-subtle)] hover:text-[var(--brand)] transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Live Radar
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Hiring Companies Directory
          </h1>
          <p className="text-xs sm:text-sm text-[var(--fg-muted)] max-w-2xl">
            Live index of product companies, fintechs, and remote startups with verified open ATS roles — no ghost listings or demo placeholders.
          </p>
        </div>

        <Suspense
          fallback={
            <div className="card-elevated rounded-2xl p-8 text-center text-xs text-[var(--fg-subtle)]">
              Loading live hiring companies...
            </div>
          }
        >
          <CompaniesDirectoryContent />
        </Suspense>
      </div>
    </main>
  );
}
