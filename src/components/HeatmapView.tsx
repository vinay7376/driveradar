'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ArrowRight, MapPin } from 'lucide-react';
import { CITY_HUBS } from '@/lib/data';
import { isLikelyBpoTrap } from '@/lib/matcher';
import { cityToSlug } from '@/lib/seo-cities';
import type { JobOpportunity } from '@/lib/types';

interface HeatmapViewProps {
  jobs: JobOpportunity[];
  onExploreCity: (city: string) => void;
}

export function HeatmapView({ jobs, onExploreCity }: HeatmapViewProps) {
  const [selectedCityName, setSelectedCityName] = useState('Bengaluru');

  const liveCityHubs = useMemo(() => {
    const activeJobs = jobs.filter((j) => !isLikelyBpoTrap(j));
    return CITY_HUBS.map((hub) => {
      const cityJobs = activeJobs.filter((j) => j.city === hub.city);
      const addedWalkins = cityJobs.filter((j) => j.category === 'walkin').length;
      const addedStartups = cityJobs.filter((j) => j.category === 'startup').length;
      return {
        ...hub,
        roles: hub.roles + cityJobs.length,
        walkins: hub.walkins + addedWalkins,
        startups: hub.startups + addedStartups,
      };
    });
  }, [jobs]);

  const selectedCity = useMemo(
    () => liveCityHubs.find((c) => c.city === selectedCityName) ?? liveCityHubs[0],
    [liveCityHubs, selectedCityName]
  );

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
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Stylized India Heatmap */}
        <div className="lg:col-span-7 rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4 flex flex-col">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-semibold">India Fresher Hiring & Walk-In Heatmap</h2>
              <p className="text-xs text-[var(--fg-subtle)]">
                Click any hub to inspect live tech roles, walk-in drives & average fresher CTC.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--fg-subtle)] whitespace-nowrap">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--chart-1)]" />
              High Demand
            </span>
          </div>

          <div className="flex-1 flex items-center justify-center bg-[var(--bg)] border border-[var(--border)] rounded-lg p-3 overflow-x-auto">
            <svg viewBox="0 0 420 450" className="w-full max-w-[380px] h-auto select-none">
              <path
                d="M168 22 L195 28 L208 48 L200 72 L222 92 L245 110 L278 118 L315 128 L332 142 L322 158 L295 162 L278 188 L266 218 L244 252 L220 288 L200 328 L184 378 L168 418 L156 410 L146 368 L130 322 L114 282 L106 238 L86 210 L68 188 L88 168 L98 140 L122 124 L132 95 L146 68 L148 40 Z"
                fill="var(--surface)"
                stroke="var(--border)"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M295 162 L338 148 L368 136 L388 148 L380 172 L356 184 L338 176 L312 178 Z"
                fill="var(--surface)"
                stroke="var(--border)"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              {liveCityHubs.map((hub) => {
                const isSelected = hub.city === selectedCityName;
                const radius = Math.max(9, Math.min(20, Math.round(hub.roles / 10)));
                const fill = isSelected
                  ? 'var(--brand)'
                  : hub.roles >= 120
                    ? 'var(--chart-1)'
                    : hub.roles >= 70
                      ? 'var(--chart-2)'
                      : 'var(--chart-3)';
                const dx = hub.city === 'Mumbai' ? -14 : hub.city === 'Pune' ? 14 : hub.city === 'Chennai' ? 16 : 0;
                const anchor = hub.city === 'Mumbai' ? 'end' : hub.city === 'Pune' ? 'start' : 'middle';
                const ly =
                  hub.y - radius - 6 + (hub.city === 'Pune' ? 18 : 0) + (hub.city === 'Chennai' ? 18 : 0);

                return (
                  <g
                    key={hub.city}
                    onClick={() => setSelectedCityName(hub.city)}
                    className="cursor-pointer transition-opacity hover:opacity-90"
                  >
                    <circle cx={hub.x} cy={hub.y} r={radius + 8} fill={fill} opacity={isSelected ? 0.3 : 0.14} />
                    <circle cx={hub.x} cy={hub.y} r={radius} fill={fill} stroke="var(--bg)" strokeWidth="2" />
                    <text
                      x={hub.x + dx}
                      y={ly}
                      textAnchor={anchor}
                      fontSize="12"
                      fontWeight={isSelected ? 700 : 500}
                      fill="var(--fg)"
                    >
                      {hub.city.split(' ')[0]}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* City Detail + Rising Skills */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1 text-xs text-[var(--fg-subtle)]">
                  <MapPin className="w-3 h-3" />
                  Selected Hub (Baseline + Live Radar)
                </div>
                <h3 className="text-lg font-bold mt-0.5">{selectedCity.city}</h3>
              </div>
              <button
                onClick={() => onExploreCity(selectedCity.city)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-semibold hover:bg-[var(--brand-hover)] transition"
              >
                View Drives
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
                <div className="text-[var(--fg-subtle)]">Live Tech Roles</div>
                <div className="text-lg font-bold font-mono tabular-nums mt-0.5">{selectedCity.roles}</div>
              </div>
              <div className="p-3 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
                <div className="text-[var(--fg-subtle)]">Walk-In Drives</div>
                <div className="text-lg font-bold font-mono tabular-nums mt-0.5 text-[var(--success)]">
                  {selectedCity.walkins}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
                <div className="text-[var(--fg-subtle)]">Early Startups</div>
                <div className="text-lg font-bold font-mono tabular-nums mt-0.5 text-[var(--chart-2)]">
                  {selectedCity.startups}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
                <div className="text-[var(--fg-subtle)]">Avg Fresher CTC</div>
                <div className="text-lg font-bold font-mono tabular-nums mt-0.5">{selectedCity.avgCtc}</div>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-[var(--fg-subtle)] mb-1.5">Top Requested Skills</div>
              <div className="flex flex-wrap gap-1.5">
                {selectedCity.topSkills.map((s) => (
                  <span key={s} className="px-2 py-0.5 rounded bg-[var(--surface-muted)] text-xs font-medium">
                    {s}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-3">
            <h3 className="text-sm font-semibold">Most Demanded Skills Across Live Feed</h3>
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
                    <div className="w-full h-2 rounded-full bg-[var(--bg)] overflow-hidden">
                      <div className="h-full rounded-full transition-all duration-300" style={{ width: `${width}%`, backgroundColor: barVar }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Comparison Table */}
      <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-semibold">All Hiring Hubs Snapshot</h3>
          <Link href="/walk-ins" className="text-xs font-semibold text-[var(--brand)] hover:underline">
            Walk-Ins Directory →
          </Link>
        </div>
        <table className="w-full text-xs text-left min-w-[580px]">
          <thead className="text-[var(--fg-subtle)] border-b border-[var(--border)]">
            <tr>
              <th className="py-2 pr-3 font-medium">City</th>
              <th className="py-2 px-3 font-medium">Live Tech Roles</th>
              <th className="py-2 px-3 font-medium">Walk-In Drives</th>
              <th className="py-2 px-3 font-medium">Early Startups</th>
              <th className="py-2 px-3 font-medium">Avg Fresher CTC</th>
              <th className="py-2 pl-3 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {liveCityHubs.map((hub) => (
              <tr
                key={hub.city}
                onClick={() => setSelectedCityName(hub.city)}
                className={`cursor-pointer hover:bg-[var(--surface-muted)]/60 transition ${
                  hub.city === selectedCityName ? 'bg-[var(--surface-muted)]/40' : ''
                }`}
              >
                <td className="py-2.5 pr-3 font-semibold">{hub.city}</td>
                <td className="py-2.5 px-3 font-mono tabular-nums">{hub.roles}</td>
                <td className="py-2.5 px-3 font-mono tabular-nums text-[var(--success)] font-medium">{hub.walkins}</td>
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
                    className="text-[var(--brand)] hover:underline font-medium"
                  >
                    Explore →
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
