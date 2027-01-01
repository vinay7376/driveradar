'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ArrowRight, Building2, IndianRupee, MapPin, TrendingUp, Users } from 'lucide-react';
import { CITY_HUBS } from '@/lib/data';
import { isLikelyBpoTrap } from '@/lib/matcher';
import { cityToSlug } from '@/lib/seo-cities';
import type { JobOpportunity } from '@/lib/types';

const IndiaLeafletMap = dynamic(
  () => import('./IndiaLeafletMap').then((mod) => mod.IndiaLeafletMap),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[390px] sm:h-[430px] rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] flex flex-col items-center justify-center gap-2 text-xs text-[var(--fg-subtle)]">
        <MapPin className="w-6 h-6 text-[var(--brand)] animate-pulse" />
        <span>Loading live interactive India map…</span>
      </div>
    ),
  }
);

interface HeatmapViewProps {
  jobs: JobOpportunity[];
  onExploreCity: (city: string) => void;
}

function matchesCityHub(jobCity: string, hubCity: string): boolean {
  const j = jobCity.toLowerCase();
  const h = hubCity.toLowerCase();
  if (j === h) return true;
  if (h === 'bengaluru') return j.includes('bengaluru') || j.includes('bangalore');
  if (h === 'noida / ncr') {
    return j.includes('noida') || j.includes('delhi') || j.includes('gurugram') || j.includes('gurgaon') || j.includes('ncr');
  }
  return j.includes(h);
}

export function HeatmapView({ jobs, onExploreCity }: HeatmapViewProps) {
  const [selectedCityName, setSelectedCityName] = useState('Bengaluru');

  const activeJobs = useMemo(() => jobs.filter((j) => !isLikelyBpoTrap(j)), [jobs]);

  const liveCityHubs = useMemo(() => {
    return CITY_HUBS.map((hub) => {
      const cityJobs = activeJobs.filter((j) => matchesCityHub(j.city, hub.city));
      const walkins = cityJobs.filter((j) => j.category === 'walkin').length;
      const startups = cityJobs.filter((j) => j.category === 'startup').length;
      const skillCounts = new Map<string, number>();
      cityJobs.forEach((j) => {
        j.skills.forEach((s) => skillCounts.set(s, (skillCounts.get(s) ?? 0) + 1));
      });
      const liveTopSkills = Array.from(skillCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([skill]) => skill);
      return {
        ...hub,
        roles: cityJobs.length,
        walkins,
        startups,
        topSkills: liveTopSkills,
        liveCount: cityJobs.length,
      };
    });
  }, [activeJobs]);

  const remoteCount = useMemo(
    () => activeJobs.filter((j) => j.workMode === 'Remote' || j.city.toLowerCase().includes('remote')).length,
    [activeJobs]
  );

  const selectedCity = useMemo(
    () => liveCityHubs.find((c) => c.city === selectedCityName) ?? liveCityHubs[0],
    [liveCityHubs, selectedCityName]
  );

  const totalLiveMetrics = useMemo(() => {
    return {
      roles: activeJobs.length,
      walkins: activeJobs.filter((j) => j.category === 'walkin').length,
      startups: activeJobs.filter((j) => j.category === 'startup').length,
      remote: remoteCount,
    };
  }, [activeJobs, remoteCount]);

  const risingSkills = useMemo(() => {
    const counts = new Map<string, number>();
    jobs
      .filter((j) => !isLikelyBpoTrap(j))
      .forEach((j) => {
        j.skills.forEach((s) => counts.set(s, (counts.get(s) ?? 0) + 1));
      });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [jobs]);

  const maxCount = risingSkills[0]?.[1] ?? 1;

  return (
    <div className="space-y-5">
      {/* Top 3D KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="card-3d rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-[var(--fg-subtle)]">Total Tracked Roles</div>
            <div className="text-2xl font-bold font-mono tabular-nums mt-0.5">{totalLiveMetrics.roles}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>
        <div className="card-3d rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-[var(--fg-subtle)]">Active Walk-In Drives</div>
            <div className="text-2xl font-bold font-mono tabular-nums mt-0.5 text-[var(--success)]">
              {totalLiveMetrics.walkins}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-[var(--success)] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </div>
        <div className="card-3d rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-[var(--fg-subtle)]">Early-Stage Startups</div>
            <div className="text-2xl font-bold font-mono tabular-nums mt-0.5 text-[var(--chart-2)]">
              {totalLiveMetrics.startups}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-[var(--chart-2)] flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
        </div>
        <div className="card-3d rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-[var(--fg-subtle)]">Remote Live Roles</div>
            <div className="text-2xl font-bold font-mono tabular-nums mt-0.5 text-[var(--brand)]">
              {totalLiveMetrics.remote}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-[var(--warning)] flex items-center justify-center shrink-0">
            <IndianRupee className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Interactive Real India Map + Selected Hub Card */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-8 card-elevated rounded-2xl p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold tracking-tight">Live India Hiring & Walk-In Radar Map</h2>
              <p className="text-xs text-[var(--fg-subtle)] mt-0.5">
                Zoom, pan, and click any pulsing hub marker to explore real fresher tech roles & walk-ins.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] text-[11px] font-semibold">
              8 Metro Tech Hubs
            </span>
          </div>

          <IndiaLeafletMap
            hubs={liveCityHubs}
            selectedCityName={selectedCityName}
            onSelectCity={setSelectedCityName}
          />
        </div>

        {/* City Detail + Rising Skills */}
        <div className="xl:col-span-4 space-y-4">
          <div className="card-elevated rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--fg-subtle)]">
                  <MapPin className="w-3 h-3 text-[var(--brand)]" />
                  Selected Tech Hub
                </div>
                <h3 className="text-xl font-bold tracking-tight mt-0.5">{selectedCity.city}</h3>
              </div>
              <button
                onClick={() => onExploreCity(selectedCity.city)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-semibold hover:bg-[var(--brand-hover)] shadow-sm transition"
              >
                View Drives
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-[var(--surface-muted)]/60 border border-[var(--border)]">
                <div className="text-[var(--fg-subtle)]">Live Tech Roles</div>
                <div className="text-lg font-bold font-mono tabular-nums mt-0.5">{selectedCity.roles}</div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--surface-muted)]/60 border border-[var(--border)]">
                <div className="text-[var(--fg-subtle)]">Walk-In Drives</div>
                <div className="text-lg font-bold font-mono tabular-nums mt-0.5 text-[var(--success)]">
                  {selectedCity.walkins}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--surface-muted)]/60 border border-[var(--border)]">
                <div className="text-[var(--fg-subtle)]">Early Startups</div>
                <div className="text-lg font-bold font-mono tabular-nums mt-0.5 text-[var(--chart-2)]">
                  {selectedCity.startups}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--surface-muted)]/60 border border-[var(--border)]">
                <div className="text-[var(--fg-subtle)]">Est. Market CTC</div>
                <div className="text-lg font-bold font-mono tabular-nums mt-0.5">{selectedCity.avgCtc}</div>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-[var(--fg-subtle)] mb-2">Live Skills Requested in {selectedCity.city}</div>
              {selectedCity.topSkills.length === 0 ? (
                <p className="text-xs text-[var(--fg-subtle)] italic">
                  No live roles posted in {selectedCity.city} right now — check Remote roles!
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {selectedCity.topSkills.map((s) => (
                    <span
                      key={s}
                      className="px-2.5 py-1 rounded-lg bg-[var(--surface-muted)] border border-[var(--border)] text-xs font-medium"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="card-elevated rounded-2xl p-4 sm:p-5 space-y-3">
            <h3 className="text-sm font-bold tracking-tight">Most Demanded Skills Across Live Feed</h3>
            <div className="space-y-2.5">
              {risingSkills.map(([skill, count], idx) => {
                const width = Math.round((count / maxCount) * 100);
                const barVar = `var(--chart-${(idx % 4) + 1})`;
                return (
                  <div key={skill} className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="font-medium">{skill}</span>
                      <span className="font-mono tabular-nums text-[var(--fg-subtle)]">{count} live JDs</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${width}%`, backgroundColor: barVar }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Comparison Table */}
      <div className="card-elevated rounded-2xl p-4 sm:p-5 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-bold tracking-tight">All Hiring Hubs Snapshot</h3>
          <Link href="/walk-ins" className="text-xs font-semibold text-[var(--brand)] hover:underline">
            Walk-Ins Directory →
          </Link>
        </div>
        <table className="w-full text-xs text-left min-w-[580px]">
          <thead className="text-[var(--fg-subtle)] border-b border-[var(--border)]">
            <tr>
              <th className="py-2.5 pr-3 font-medium">City</th>
              <th className="py-2.5 px-3 font-medium">Live Tech Roles</th>
              <th className="py-2.5 px-3 font-medium">Walk-In Drives</th>
              <th className="py-2.5 px-3 font-medium">Early Startups</th>
              <th className="py-2.5 px-3 font-medium">Est. Market CTC</th>
              <th className="py-2.5 pl-3 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {liveCityHubs.map((hub) => {
              const active = hub.city === selectedCityName;
              return (
                <tr
                  key={hub.city}
                  onClick={() => setSelectedCityName(hub.city)}
                  className={`cursor-pointer hover:bg-[var(--surface-muted)]/60 transition ${
                    active ? 'bg-[var(--brand-soft)]/35' : ''
                  }`}
                >
                  <td className="py-2.5 pr-3 font-semibold">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          active ? 'bg-[var(--brand)]' : 'bg-[var(--border-strong)]'
                        }`}
                      />
                      {hub.city}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums">{hub.roles}</td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-[var(--success)] font-semibold">
                    {hub.walkins}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums">{hub.startups}</td>
                  <td className="py-2.5 px-3 font-mono tabular-nums">{hub.avgCtc}</td>
                  <td className="py-2.5 pl-3 text-right whitespace-nowrap space-x-3">
                    <Link
                      href={`/city/${cityToSlug(hub.city)}`}
                      onClick={(e) => e.stopPropagation()}
                      className="text-[var(--fg-muted)] hover:text-[var(--fg)] hover:underline"
                    >
                      City Page
                    </Link>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onExploreCity(hub.city);
                      }}
                      className="text-[var(--brand)] hover:underline font-semibold"
                    >
                      Explore →
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
