import { Suspense } from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { ArrowRight, Briefcase, Building2 } from 'lucide-react';
import { DirectoryShell } from '@/components/DirectoryShell';
import { isDatabaseConfigured } from '@/db';
import { queryActiveOpportunities } from '@/db/repositories/opportunities';
import { matchesRoleCategory, ROLE_CATEGORIES } from '@/lib/role-categories';
import type { JobOpportunity } from '@/lib/types';

export const metadata: Metadata = {
  title: 'Jobs by Role Category — DriveRadar',
  description:
    'Browse verified fresher and early-career engineering jobs across Backend, Frontend, Full-Stack, Data/AI, Internships, DevOps, and Mobile.',
};

async function RolesGridContent() {
  await connection();
  let jobs: JobOpportunity[] = [];
  if (isDatabaseConfigured()) {
    try {
      const res = await queryActiveOpportunities({ limit: 500, techOnly: true });
      jobs = res.items;
    } catch {
      jobs = [];
    }
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {ROLE_CATEGORIES.map((cat) => {
        const count = jobs.filter((j) => matchesRoleCategory(j, cat)).length;
        return (
          <Link
            key={cat.slug}
            href={`/roles/${cat.slug}`}
            className="card-3d rounded-2xl p-5 flex flex-col gap-3 group hover:border-[var(--brand)] transition"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="w-9 h-9 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] flex items-center justify-center">
                <Briefcase className="w-4 h-4" />
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-[var(--surface-muted)] text-xs font-bold font-mono tabular-nums">
                {count} live
              </span>
            </div>
            <div>
              <h2 className="text-sm font-bold group-hover:text-[var(--brand)] transition">
                {cat.shortLabel}
              </h2>
              <p className="text-xs text-[var(--fg-muted)] mt-1 leading-relaxed">
                {cat.description}
              </p>
            </div>
            <div className="flex flex-wrap gap-1 mt-auto">
              {cat.skillsHint.slice(0, 3).map((s) => (
                <span
                  key={s}
                  className="px-2 py-0.5 rounded border border-[var(--border)] text-[11px] text-[var(--fg-subtle)]"
                >
                  {s}
                </span>
              ))}
            </div>
            <div className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand)] pt-1">
              Explore roles
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </Link>
        );
      })}
    </div>
  );
}

export default function RolesIndexPage() {
  return (
    <DirectoryShell
      active="roles"
      eyebrow={
        <>
          <Briefcase className="w-3.5 h-3.5" />
          Role Categories
        </>
      }
      title="Browse Jobs by Role"
      description="Direct ATS and public remote openings categorized by engineering track — updated automatically from 77 verified sources."
      badge={
        <Link
          href="/companies"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--brand)] text-xs font-semibold transition"
        >
          <Building2 className="w-3.5 h-3.5 text-[var(--brand)]" />
          Companies Directory
        </Link>
      }
    >
      <Suspense
        fallback={
          <div className="card-elevated rounded-2xl p-8 text-center text-xs text-[var(--fg-subtle)]">
            Loading live role categories...
          </div>
        }
      >
        <RolesGridContent />
      </Suspense>
    </DirectoryShell>
  );
}
