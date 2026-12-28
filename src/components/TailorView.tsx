'use client';

import { useMemo, useState } from 'react';
import { Check, Copy, Download, Loader2, Printer, Save, ShieldCheck } from 'lucide-react';
import { buildTailoredOutput, isLikelyBpoTrap, rankProjectsForJob } from '@/lib/matcher';
import type { JobOpportunity, MasterProfile, TrackerEntry } from '@/lib/types';

interface TailorViewProps {
  jobs: JobOpportunity[];
  profile: MasterProfile;
  selectedJobId: string;
  onSelectJobId: (jobId: string) => void;
  onSaveSnapshot: (entry: TrackerEntry) => void;
  onToast: (msg: string) => void;
}

export function TailorView({
  jobs,
  profile,
  selectedJobId,
  onSelectJobId,
  onSaveSnapshot,
  onToast,
}: TailorViewProps) {
  const techJobs = useMemo(() => jobs.filter((j) => !isLikelyBpoTrap(j)), [jobs]);
  const activeJob = useMemo(
    () => techJobs.find((j) => j.id === selectedJobId) ?? techJobs[0] ?? jobs[0],
    [techJobs, selectedJobId, jobs]
  );

  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>(() =>
    profile.projects.slice(0, 2).map((p) => p.id)
  );
  const [outputTab, setOutputTab] = useState<'resume' | 'email' | 'qa'>('resume');
  const [copied, setCopied] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [aiOverride, setAiOverride] = useState<{
    jobId: string;
    mode: 'gemini' | 'deterministic';
    summary: string;
    coldEmailSubject: string;
    coldEmailBody: string;
    blocked: string[];
  } | null>(null);

  const rankedProjects = useMemo(
    () => (activeJob ? rankProjectsForJob(activeJob, profile.projects) : []),
    [activeJob, profile.projects]
  );

  const tailored = useMemo(
    () => (activeJob ? buildTailoredOutput(activeJob, profile, selectedProjectIds) : null),
    [activeJob, profile, selectedProjectIds]
  );

  if (!activeJob || !tailored) {
    return (
      <div className="p-8 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-center text-xs text-[var(--fg-subtle)]">
        Add a tech opportunity in Live Radar first to tailor your resume.
      </div>
    );
  }

  const activeOverride = aiOverride && aiOverride.jobId === activeJob.id ? aiOverride : null;
  const effectiveSummary = activeOverride?.summary ?? tailored.summary;
  const effectiveSubject = activeOverride?.coldEmailSubject ?? tailored.coldEmailSubject;
  const effectiveBody = activeOverride?.coldEmailBody ?? tailored.coldEmailBody;

  const handleAiPolish = async () => {
    setAiLoading(true);
    try {
      const res = await fetch('/api/tailor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job: activeJob, profile, selectedProjectIds }),
      });
      const raw = await res.text();
      const data = JSON.parse(raw) as {
        mode?: 'gemini' | 'deterministic';
        summary?: string;
        coldEmailSubject?: string;
        coldEmailBody?: string;
        blockedUnverifiedMentions?: string[];
      };
      if (res.ok && data.summary && data.coldEmailSubject && data.coldEmailBody) {
        setAiOverride({
          jobId: activeJob.id,
          mode: data.mode ?? 'deterministic',
          summary: data.summary,
          coldEmailSubject: data.coldEmailSubject,
          coldEmailBody: data.coldEmailBody,
          blocked: data.blockedUnverifiedMentions ?? [],
        });
        onToast(
          data.mode === 'gemini'
            ? 'Polished with Gemini + verified by guardrail!'
            : 'Verified deterministic tailor refreshed (set GEMINI_API_KEY for LLM polish).'
        );
      } else {
        setAiOverride({
          jobId: activeJob.id,
          mode: 'deterministic',
          summary: tailored.summary,
          coldEmailSubject: tailored.coldEmailSubject,
          coldEmailBody: tailored.coldEmailBody,
          blocked: [],
        });
        onToast('Used local truthful engine (API unavailable).');
      }
    } catch {
      setAiOverride({
        jobId: activeJob.id,
        mode: 'deterministic',
        summary: tailored.summary,
        coldEmailSubject: tailored.coldEmailSubject,
        coldEmailBody: tailored.coldEmailBody,
        blocked: [],
      });
      onToast('Used local truthful engine (no API key / proxy block).');
    } finally {
      setAiLoading(false);
    }
  };

  const toggleProject = (pid: string) => {
    setSelectedProjectIds((prev) =>
      prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid]
    );
  };

  const handleCopy = () => {
    const content =
      outputTab === 'email'
        ? `Subject: ${effectiveSubject}\n\n${effectiveBody}`
        : tailored.customQA.map((q) => `Q: ${q.question}\nA: ${q.answer}`).join('\n\n');
    navigator.clipboard?.writeText(content).then(() => {
      setCopied(true);
      onToast('Copied to clipboard!');
      setTimeout(() => setCopied(false), 1800);
    });
  };

  const handleSave = () => {
    onSaveSnapshot({
      id: `t_${Date.now()}`,
      jobId: activeJob.id,
      company: activeJob.company,
      role: activeJob.role,
      status: 'applied',
      date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
      matchScore: tailored.afterScore,
      selectedProjectIds: [...selectedProjectIds],
      channel: activeJob.category === 'startup' ? 'Founder Cold Email' : 'Tailored ATS PDF',
      jdSnapshot: activeJob.description,
      emailSnapshot: effectiveBody.slice(0, 320),
      resumeSummarySnapshot: effectiveSummary,
    });
  };

  return (
    <div className="space-y-4">
      {/* Top Job Selector + Score Strip */}
      <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex-1 min-w-0">
          <label className="block text-xs text-[var(--fg-subtle)] mb-1">
            Target Opportunity (JD-Aligned Resume & Outreach)
          </label>
          <select
            value={activeJob.id}
            onChange={(e) => onSelectJobId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] text-sm font-medium"
          >
            {techJobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.company} — {j.role} ({j.city})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="text-right">
            <div className="text-xs text-[var(--fg-subtle)]">ATS Match</div>
            <div className="flex items-center gap-1.5 font-mono tabular-nums">
              <span className="text-sm text-[var(--fg-subtle)] line-through">{tailored.beforeScore}%</span>
              <span className="text-xs text-[var(--fg-subtle)]">→</span>
              <span className="text-xl font-bold text-[var(--success)]">{tailored.afterScore}%</span>
            </div>
          </div>
          <button
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] text-xs font-semibold transition whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            Save Snapshot & Mark Applied
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Controls */}
        <div className="lg:col-span-5 space-y-3.5">
          <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4">
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--success)]">
                <ShieldCheck className="w-4 h-4" />
                Truthfulness Guardrail Enforced
              </div>
              <button
                onClick={handleAiPolish}
                disabled={aiLoading}
                className="px-2 py-1 rounded border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-muted)] text-xs font-medium disabled:opacity-60"
              >
                {aiLoading ? 'Polishing...' : 'Run /api/tailor'}
              </button>
            </div>
            <p className="text-xs text-[var(--fg-subtle)] leading-relaxed">
              Only verified skills & projects from your Master Profile appear in the generated resume or cold email.
              Missing JD keywords are strictly sent to your Prep Gap list — never fabricated.
              {activeOverride && (
                <span className="block mt-1 font-mono text-[var(--brand)]">
                  Engine: {activeOverride.mode} · Unverified blocked: {activeOverride.blocked.length}
                </span>
              )}
            </p>
          </div>

          <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-3">
            <div>
              <div className="text-xs font-semibold mb-1.5">Matched Keywords (Verified)</div>
              <div className="flex flex-wrap gap-1.5">
                {tailored.matchedSkills.length > 0 ? (
                  tailored.matchedSkills.map((s) => (
                    <span key={s} className="px-2 py-0.5 rounded bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] text-xs font-medium">
                      ✓ {s}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-[var(--fg-subtle)]">Add verified skills in Master Profile.</span>
                )}
              </div>
            </div>
            <div className="pt-2.5 border-t border-[var(--border)]">
              <div className="text-xs font-semibold mb-1.5">Missing Keywords (Not Added to Resume)</div>
              <div className="flex flex-wrap gap-1.5">
                {tailored.missingSkills.length > 0 ? (
                  tailored.missingSkills.map((s) => (
                    <span key={s} className="px-2 py-0.5 rounded border border-[var(--warning)] text-[var(--warning)] text-xs">
                      + Gap: {s}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-[var(--success)]">Zero skill gaps detected for this JD!</span>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-2.5">
            <div className="text-xs font-semibold">Prioritize Verified Projects (Ranked by JD Fit)</div>
            {rankedProjects.map(({ project, relevanceCount }) => {
              const checked = selectedProjectIds.includes(project.id);
              return (
                <label
                  key={project.id}
                  className={`flex items-start gap-2.5 p-2.5 rounded-lg bg-[var(--bg)] border cursor-pointer text-xs transition ${
                    checked ? 'border-[var(--brand)]' : 'border-[var(--border)]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleProject(project.id)}
                    className="mt-0.5 accent-[var(--brand)]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">{project.name}</div>
                    <div className="text-[var(--fg-subtle)] mt-0.5">
                      {project.stack.join(' · ')} —{' '}
                      <span className="text-[var(--success)] font-medium">{relevanceCount} match</span>
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        {/* Right Output Panel */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {[
                { key: 'resume', label: 'ATS Resume PDF' },
                { key: 'email', label: 'Founder / Apply Email' },
                { key: 'qa', label: 'Custom Form Answers' },
              ].map((t) => (
                <button
                  key={t.key}
                  onClick={() => setOutputTab(t.key as 'resume' | 'email' | 'qa')}
                  className={`px-3 py-1.5 rounded-full border text-xs font-medium whitespace-nowrap transition ${
                    outputTab === t.key
                      ? 'bg-[var(--brand)] text-[var(--brand-fg)] border-[var(--brand)]'
                      : 'bg-[var(--surface)] text-[var(--fg-muted)] border-[var(--border)] hover:bg-[var(--surface-muted)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {outputTab === 'resume' ? (
              <div className="flex items-center gap-1.5">
                <button
                  disabled={downloadingPdf}
                  onClick={async () => {
                    setDownloadingPdf(true);
                    try {
                      const res = await fetch('/api/resume-pdf', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          job: activeJob,
                          profile,
                          selectedProjectIds,
                          summaryOverride: effectiveSummary,
                        }),
                      });
                      if (!res.ok) throw new Error('PDF endpoint unavailable');
                      const blob = await res.blob();
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${profile.name.replace(/\s+/g, '_')}_${activeJob.company.replace(/\s+/g, '')}_ATS.pdf`;
                      a.click();
                      URL.revokeObjectURL(url);
                      onToast('Downloaded ATS-friendly PDF resume!');
                    } catch {
                      onToast('Direct PDF blocked in preview — opening Print/Save PDF fallback.');
                      window.print();
                    } finally {
                      setDownloadingPdf(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] text-xs font-semibold disabled:opacity-60"
                >
                  {downloadingPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                  Download ATS PDF
                </button>
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] text-xs font-medium"
                  title="Print or Save as PDF"
                >
                  <Printer className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] text-xs font-medium"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy Text'}
              </button>
            )}
          </div>

          {outputTab === 'resume' && (
            <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] overflow-hidden">
              <div id="printable-resume" className="p-6 space-y-4 text-xs leading-relaxed">
                <div className="border-b border-[var(--border)] pb-3 flex flex-wrap justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold tracking-tight">{profile.name}</h2>
                    <div className="text-[var(--fg-subtle)]">
                      {profile.college} · Batch {profile.batch} · CGPA {profile.cgpa}
                    </div>
                  </div>
                  <div className="font-mono text-[var(--fg-subtle)] sm:text-right">
                    <div>{profile.email} · {profile.phone}</div>
                    <div>{profile.github} · {profile.linkedin}</div>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider mb-1">Summary ({activeJob.role})</h3>
                  <p>{effectiveSummary}</p>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider mb-1">Technical Skills (JD-Prioritized)</h3>
                  <p>{tailored.prioritizedSkills.join(' · ')}</p>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider mb-1.5">Selected Projects</h3>
                  <div className="space-y-3">
                    {tailored.selectedProjects.length > 0 ? (
                      tailored.selectedProjects.map((proj) => (
                        <div key={proj.id}>
                          <div className="flex flex-wrap justify-between gap-1 font-semibold">
                            <span>{proj.name}</span>
                            <span className="font-normal font-mono text-[var(--fg-subtle)]">{proj.stack.join(', ')}</span>
                          </div>
                          <ul className="list-disc pl-4 mt-1 space-y-0.5">
                            {proj.bullets.map((b, i) => (
                              <li key={i}>{b}</li>
                            ))}
                          </ul>
                        </div>
                      ))
                    ) : (
                      <p className="text-[var(--fg-subtle)]">Select at least one project on the left.</p>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--border)] flex justify-between text-[var(--fg-subtle)]">
                  <span>Single-column · 100% ATS-parseable selectable text</span>
                  <span>DriveRadar Truthful Tailor</span>
                </div>
              </div>
            </div>
          )}

          {outputTab === 'email' && (
            <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="p-2.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
                  <span className="text-[var(--fg-subtle)]">To: </span>
                  <span className="font-medium font-mono">{activeJob.founderEmail ?? 'careers@company.in'}</span>
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] truncate">
                  <span className="text-[var(--fg-subtle)]">Attachment: </span>
                  <span className="font-medium">{profile.name.replace(/\s+/g, '_')}_{activeJob.company.replace(/\s+/g, '')}.pdf</span>
                </div>
              </div>
              <div>
                <div className="text-[var(--fg-subtle)] mb-1">Subject</div>
                <input
                  readOnly
                  value={effectiveSubject}
                  className="w-full px-3 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-medium"
                />
              </div>
              <div>
                <div className="text-[var(--fg-subtle)] mb-1">Draft Body</div>
                <textarea
                  readOnly
                  rows={11}
                  value={effectiveBody}
                  className="w-full px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono leading-relaxed"
                />
              </div>
            </div>
          )}

          {outputTab === 'qa' && (
            <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-2.5 text-xs">
              {tailored.customQA.map((item) => (
                <div key={item.question} className="p-3 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
                  <div className="font-semibold mb-1">{item.question}</div>
                  <p className="text-[var(--fg-muted)] leading-relaxed">{item.answer}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
