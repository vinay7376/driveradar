'use client';

import { useMemo } from 'react';
import { CheckSquare, Square } from 'lucide-react';
import { computeSkillGaps } from '@/lib/matcher';
import type { JobOpportunity, MasterProfile, PrepItem, TrackerEntry } from '@/lib/types';

interface PrepViewProps {
  jobs: JobOpportunity[];
  profile: MasterProfile;
  tracker: TrackerEntry[];
  checklist: PrepItem[];
  onLearnSkill: (skill: string) => void;
  onToggleChecklist: (id: string) => void;
}

export function PrepView({
  jobs,
  profile,
  tracker,
  checklist,
  onLearnSkill,
  onToggleChecklist,
}: PrepViewProps) {
  const gaps = useMemo(() => computeSkillGaps(jobs, profile), [jobs, profile]);
  const hoursSaved = Math.max(3, Math.round(tracker.length * 1.8));

  return (
    <div className="space-y-4">
      <div className="card-elevated rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Stop Applying. Start Preparing.</h2>
          <p className="text-xs text-[var(--fg-subtle)]">
            Every skill below comes directly from live tech JDs missing in your Master Profile.
          </p>
        </div>
        <div className="sm:text-right shrink-0">
          <div className="text-xs text-[var(--fg-subtle)]">Weekly Form-Filling Saved</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[var(--success)]">{hoursSaved} hrs</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 card-elevated rounded-2xl p-4 space-y-3">
          <div>
            <h3 className="text-sm font-semibold">Top Missing Skills Across Live Tech Roles</h3>
            <p className="text-xs text-[var(--fg-subtle)]">
              After building a small project with a skill, mark it learned to unlock higher match scores.
            </p>
          </div>
          {gaps.length === 0 ? (
            <div className="p-4 rounded-lg bg-[var(--bg)] border border-[var(--border)] text-xs text-[var(--success)] font-medium">
              Zero major skill gaps remaining across all live tech roles!
            </div>
          ) : (
            <div className="space-y-2.5">
              {gaps.map((gap) => (
                <div
                  key={gap.skill}
                  className="p-3 rounded-lg bg-[var(--bg)] border border-[var(--border)] flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold">{gap.skill}</span>
                      <span className="font-mono tabular-nums text-[var(--fg-subtle)]">
                        {gap.percentage}% of live roles
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[var(--surface-muted)] mt-1.5 overflow-hidden">
                      <div
                        className="h-full bg-[var(--warning)] rounded-full"
                        style={{ width: `${Math.min(100, gap.percentage * 1.6)}%` }}
                      />
                    </div>
                  </div>
                  <button
                    onClick={() => onLearnSkill(gap.skill)}
                    className="px-2.5 py-1 rounded-md border border-[var(--border)] hover:bg-[var(--brand-soft)] hover:text-[var(--brand-soft-fg)] font-medium shrink-0 transition"
                  >
                    + Mark Learned
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 card-elevated rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-semibold">Focused Daily Prep Checklist</h3>
          <div className="space-y-2">
            {checklist.length === 0 ? (
              <div className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs text-[var(--fg-subtle)] leading-relaxed">
                No personal checklist items yet. Focus first on the live missing skills on the left — mark any skill as learned once you build a project with it.
              </div>
            ) : (
              checklist.map((item) => (
                <button
                  key={item.id}
                  onClick={() => onToggleChecklist(item.id)}
                  className="w-full text-left flex items-start gap-2.5 p-3 rounded-lg bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--brand)] transition text-xs"
                >
                  {item.done ? (
                    <CheckSquare className="w-4 h-4 text-[var(--success)] shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-4 h-4 text-[var(--fg-subtle)] shrink-0 mt-0.5" />
                  )}
                  <span className={item.done ? 'line-through text-[var(--fg-subtle)]' : 'text-[var(--fg)]'}>
                    {item.text}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
