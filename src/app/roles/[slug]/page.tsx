import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { ArrowLeft, Building2, ExternalLink, MapPin, ShieldCheck } from 'lucide-react';
import { isDatabaseConfigured } from '@/db';
import { queryActiveOpportunities } from '@/db/repositories/opportunities';
import { getRoleCategory, matchesRoleCategory, ROLE_CATEGORIES, type RoleCategoryDef } from '@/lib/role-categories';
import { isSafeHttpUrl, type JobOpportunity } from '@/lib/types';

export function generateStaticParams() {
  return ROLE_CATEGORIES.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const cat = getRoleCategory(slug);
  if (!cat) return { title: 'Role Not Found — DriveRadar' };
  return {
    title: `${cat.title} (India & Remote) — DriveRadar`,
    description: cat.description,
  };
}

async function RoleJobsList({ category }: { category: RoleCategoryDef }) {
  await connection();
  let matched: JobOpportunity[] = [];
  let loadError = false;

  if (isDatabaseConfigured()) {
    try {
      const res = await queryActiveOpportunities({ limit: 500, techOnly: true });
      matched = res.items.filter((job) => matchesRoleCategory(job, category));
    } catch {
      loadError = true;
    }
  }

  if (loadError) {
    return (
      <div className="card-elevated rounded-2xl p-8 text-center text-sm text-[var(--fg-muted)]">
        Unable to load live roles right now. Please try again shortly.
      </div>
    );
  }

  if (matched.length === 0) {
    return (
      <div className="card-elevated rounded-2xl p-8 text-center space-y-2">
        <div className="text-sm font-semibold">No verified {category.shortLabel} openings synced yet</div>
        <p className="text-xs text-[var(--fg-subtle)]">
          Check all live jobs on the main radar or run ATS Sync to pull the latest openings.
        </p>
        <Link
          href="/"
          className="inline-flex mt-2 px-4 py-2 rounded-lg bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-semibold"
        >
          Open Live Radar
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="text-xs text-[var(--fg-subtle)] px-1">
        Showing <strong className="text-[var(--fg)] font-mono tabular-nums">{matched.length}</strong> live verified{' '}
        {category.shortLabel} {matched.length === 1 ? 'role' : 'roles'}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {matched.map((job) => {
          const initials = job.company
            .split(' ')
            .slice(0, 2)
            .map((w) => w[0])
            .join('')
            .toUpperCase();
          return (
            <article key={job.id} className="card-3d rounded-2xl p-5 flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] flex items-center justify-center font-bold text-xs shrink-0">
                  {initials}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-bold leading-snug">{job.role}</h2>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--fg-subtle)] mt-0.5">
                    <span className="inline-flex items-center gap-1 font-medium text-[var(--fg-muted)]">
                      <Building2 className="w-3 h-3" />
                      {job.company}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {job.city} ({job.workMode})
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-[var(--success)] font-medium">
                  <ShieldCheck className="w-3 h-3" />
                  {job.source}
                </span>
                <span className="px-2 py-0.5 rounded-full border border-[var(--border)] text-[var(--fg-muted)]">
                  Batch {job.batch.join('/')}
                </span>
                <span className="px-2 py-0.5 rounded-full border border-[var(--border)] text-[var(--fg-muted)]">
                  {job.postedAgo}
                </span>
              </div>

              {job.description && (
                <p className="text-xs text-[var(--fg-muted)] line-clamp-2 leading-relaxed">
                  {job.description}
                </p>
              )}

              <div className="flex flex-wrap gap-1.5 mt-auto">
                {job.skills.slice(0, 5).map((s) => (
                  <span
                    key={s}
                    className="px-2 py-0.5 rounded border border-[var(--border)] text-[11px] text-[var(--fg-subtle)]"
                  >
                    {s}
                  </span>
                ))}
              </div>

              {job.applyUrl && isSafeHttpUrl(job.applyUrl) && (
                <a
                  href={job.applyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 w-full mt-1 px-3 py-2 rounded-lg bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] text-xs font-semibold transition"
                >
                  Apply on Official Portal
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

export default async function RoleCategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const category = getRoleCategory(slug);
  if (!category) notFound();

  return (
    <main className="min-h-screen bg-[var(--bg)] text-[var(--fg)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[var(--fg-subtle)]">
            <Link href="/roles" className="inline-flex items-center gap-1 hover:text-[var(--brand)] transition">
              <ArrowLeft className="w-3.5 h-3.5" />
              All Roles
            </Link>
            <span>·</span>
            <Link href="/companies" className="hover:text-[var(--brand)] transition">
              Companies
            </Link>
            <span>·</span>
            <Link href="/" className="hover:text-[var(--brand)] transition">
              Live Radar
            </Link>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight pt-1">
            {category.title}
          </h1>
          <p className="text-xs sm:text-sm text-[var(--fg-muted)] max-w-2xl">
            {category.description}
          </p>
        </div>

        {/* Cross-links to other role tracks */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {ROLE_CATEGORIES.map((c) => (
            <Link
              key={c.slug}
              href={`/roles/${c.slug}`}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition ${
                c.slug === category.slug
                  ? 'bg-[var(--brand)] text-[var(--brand-fg)] border-[var(--brand)]'
                  : 'bg-[var(--surface)] text-[var(--fg-muted)] border-[var(--border)] hover:bg-[var(--surface-muted)]'
              }`}
            >
              {c.shortLabel}
            </Link>
          ))}
        </div>

        <Suspense
          fallback={
            <div className="card-elevated rounded-2xl p-8 text-center text-xs text-[var(--fg-subtle)]">
              Loading live {category.shortLabel} jobs...
            </div>
          }
        >
          <RoleJobsList category={category} />
        </Suspense>
      </div>
    </main>
  );
}
