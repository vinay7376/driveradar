'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CheckCircle2, Copy, Download, Plus, Trash2, Upload, X, Zap } from 'lucide-react';
import { exportExtensionVaultPayload } from '@/lib/autofill-matcher';
import { mergeParsedIntoProfile, parseResumeText, type ParsedResumeFields } from '@/lib/resume-parser';
import type { MasterProfile, ProjectItem } from '@/lib/types';
import { CloudResumeVault } from './CloudResumeVault';

interface ProfileViewProps {
  profile: MasterProfile;
  onUpdateProfile: (profile: MasterProfile) => void;
  onOpenAutofillPreview: () => void;
  onExportData: () => void;
  onDeleteAllData: () => void;
  onToast: (msg: string) => void;
}

export function ProfileView({
  profile,
  onUpdateProfile,
  onOpenAutofillPreview,
  onExportData,
  onDeleteAllData,
  onToast,
}: ProfileViewProps) {
  const [draft, setDraft] = useState<MasterProfile>(profile);
  const [newSkill, setNewSkill] = useState('');
  const [newProjName, setNewProjName] = useState('');
  const [newProjStack, setNewProjStack] = useState('');
  const [newProjBullet, setNewProjBullet] = useState('');
  const [resumeText, setResumeText] = useState('');
  const [parsedPreview, setParsedPreview] = useState<ParsedResumeFields | null>(null);
  const [isParsing, setIsParsing] = useState(false);

  const handleResumeFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const isBinaryDoc = lowerName.endsWith('.pdf') || lowerName.endsWith('.docx');
    const isTextDoc = lowerName.endsWith('.txt') || lowerName.endsWith('.md');

    if (!isBinaryDoc && !isTextDoc) {
      onToast('Upload a .pdf, .docx, .txt, or .md resume file.');
      return;
    }

    setIsParsing(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/parse-resume', {
        method: 'POST',
        body: formData,
      });

      if (res.ok) {
        const data = (await res.json()) as {
          parsed: ParsedResumeFields;
          extractedText?: string;
          meta?: { format?: string; extractedChars?: number };
        };
        setParsedPreview(data.parsed);
        if (data.extractedText) setResumeText(data.extractedText);
        onToast(
          `Parsed "${file.name}" via server (${data.meta?.format?.toUpperCase() ?? 'FILE'}, ${data.meta?.extractedChars ?? 0} chars) — review below!`
        );
        return;
      }

      const errBody = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!isBinaryDoc && (res.status === 403 || res.status >= 500)) {
        const content = await file.text();
        setResumeText(content);
        setParsedPreview(parseResumeText(content));
        onToast(`Parsed "${file.name}" locally (server unavailable).`);
        return;
      }

      onToast(errBody?.error ?? `Failed to parse "${file.name}" (HTTP ${res.status}).`);
    } catch (err) {
      if (!isBinaryDoc) {
        try {
          const content = await file.text();
          setResumeText(content);
          setParsedPreview(parseResumeText(content));
          onToast(`Parsed "${file.name}" locally (offline fallback).`);
          return;
        } catch {
          // fall through
        }
      }
      onToast(
        err instanceof Error
          ? err.message
          : 'Unable to reach /api/parse-resume. For PDF/DOCX, retry once connected or paste text below.'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleParseResumeText = async () => {
    if (resumeText.trim().length < 20) {
      onToast('Paste at least 20 characters of resume text.');
      return;
    }

    setIsParsing(true);
    try {
      const res = await fetch('/api/parse-resume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText: resumeText }),
      });

      if (res.ok) {
        const data = (await res.json()) as { parsed: ParsedResumeFields };
        setParsedPreview(data.parsed);
        onToast('Resume extracted via /api/parse-resume — review & click Apply!');
        return;
      }

      const errBody = (await res.json().catch(() => null)) as { error?: string } | null;
      if (res.status === 403 || res.status >= 500) {
        const result = parseResumeText(resumeText);
        setParsedPreview(result);
        onToast('Resume extracted locally (server unavailable) — review & click Apply!');
        return;
      }

      onToast(errBody?.error ?? `Unable to parse resume (HTTP ${res.status}).`);
    } catch {
      try {
        const result = parseResumeText(resumeText);
        setParsedPreview(result);
        onToast('Resume extracted locally (offline fallback) — review & click Apply!');
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Paste at least 20 characters.');
      }
    } finally {
      setIsParsing(false);
    }
  };

  const applyParsedResume = () => {
    if (!parsedPreview) return;
    const merged = mergeParsedIntoProfile(profile, parsedPreview);
    onUpdateProfile(merged);
    setDraft(merged);
    setParsedPreview(null);
    setResumeText('');
    onToast('Merged verified fields & skills into your Master Profile!');
  };

  const saveBasic = () => {
    onUpdateProfile({ ...draft, skills: profile.skills, projects: profile.projects });
    onToast('Master Profile saved! All match scores updated.');
  };

  const addSkill = () => {
    const val = newSkill.trim();
    if (!val) return;
    if (profile.skills.some((s) => s.toLowerCase() === val.toLowerCase())) {
      setNewSkill('');
      return;
    }
    const updated = { ...profile, skills: [...profile.skills, val] };
    onUpdateProfile(updated);
    setDraft(updated);
    setNewSkill('');
    onToast(`Added "${val}" to Verified Skills Matrix.`);
  };

  const removeSkill = (skill: string) => {
    const updated = { ...profile, skills: profile.skills.filter((s) => s !== skill) };
    onUpdateProfile(updated);
    setDraft(updated);
  };

  const addProject = () => {
    if (!newProjName.trim() || !newProjBullet.trim()) {
      onToast('Enter both project title and at least one impact bullet.');
      return;
    }
    const proj: ProjectItem = {
      id: `p_${Date.now()}`,
      name: newProjName.trim(),
      stack: newProjStack
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      bullets: [newProjBullet.trim()],
    };
    const updated = { ...profile, projects: [proj, ...profile.projects] };
    onUpdateProfile(updated);
    setDraft(updated);
    setNewProjName('');
    setNewProjStack('');
    setNewProjBullet('');
    onToast(`Added project "${proj.name}" to Master Vault.`);
  };

  return (
    <div className="space-y-4">
      <div className="card-elevated rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Fill Once, Reuse Everywhere</h2>
          <p className="text-xs text-[var(--fg-subtle)]">
            Updating your Verified Skills Matrix recalculates match % across Live Radar and Resume Tailor immediately.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={async () => {
              const payload = JSON.stringify(exportExtensionVaultPayload(profile), null, 2);
              try {
                await navigator.clipboard.writeText(payload);
                onToast('Copied Extension Sync JSON! Paste it inside the DriveRadar Chrome popup.');
              } catch {
                onToast('Clipboard unavailable — allow clipboard access and retry.');
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-muted)] text-xs font-semibold transition"
          >
            <Copy className="w-3.5 h-3.5" />
            Copy Extension JSON
          </button>
          <button
            onClick={onOpenAutofillPreview}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] text-xs font-semibold transition"
          >
            <Zap className="w-3.5 h-3.5" />
            Preview 1-Click Autofill
          </button>
        </div>
      </div>

      {/* Resume Import & Auto-Parse Card */}
      <div className="card-elevated rounded-2xl p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold">Quick Import: Resume → Master Profile</h3>
            <p className="text-[var(--fg-subtle)]">
              Upload a <code className="font-mono text-[11px]">.pdf</code>, <code className="font-mono text-[11px]">.docx</code>, <code className="font-mono text-[11px]">.txt</code>, or <code className="font-mono text-[11px]">.md</code> resume (max 5 MB) or paste text — review before merging.
            </p>
          </div>
          <label
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] font-medium ${
              isParsing ? 'opacity-60 cursor-wait' : 'hover:bg-[var(--surface-muted)] cursor-pointer'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            {isParsing ? 'Parsing...' : 'Upload PDF / DOCX / TXT'}
            <input
              type="file"
              accept=".pdf,.docx,.txt,.md"
              disabled={isParsing}
              onChange={handleResumeFile}
              className="hidden"
            />
          </label>
        </div>

        <textarea
          rows={3}
          value={resumeText}
          onChange={(e) => setResumeText(e.target.value)}
          placeholder="Or paste raw resume text here (e.g. Name, Email, Phone, CGPA, GitHub, Skills, Projects)..."
          className="w-full px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono focus:outline-none focus:border-[var(--brand)]"
        />

        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleParseResumeText}
            disabled={isParsing}
            className="px-3 py-1.5 rounded-lg bg-[var(--surface-muted)] hover:bg-[var(--brand)] hover:text-[var(--brand-fg)] border border-[var(--border)] font-semibold transition disabled:opacity-60"
          >
            {isParsing ? 'Extracting...' : 'Extract Fields'}
          </button>
          <button
            onClick={() =>
              setResumeText(
                `Priya Verma\npriya.verma26@gmail.com | +91 98123 45678 | Pune\ngithub.com/priyaverma | linkedin.com/in/priyaverma-dev\nB.Tech CSE, Batch 2026 | CGPA: 8.9/10\nSkills: Python, Java, React, TypeScript, Docker, Redis, PostgreSQL, AWS, DSA\nProjects\nCloudWatch Lite | Docker, AWS, Python`
              )
            }
            className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-[var(--fg-subtle)] hover:bg-[var(--surface-muted)]"
          >
            Load Sample Resume
          </button>
        </div>

        {parsedPreview && (
          <div className="p-3 rounded-lg bg-[var(--bg)] border border-[var(--brand)]/50 space-y-2">
            <div className="flex items-center gap-1.5 text-[var(--success)] font-semibold">
              <CheckCircle2 className="w-4 h-4" />
              {parsedPreview.confidenceNote}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[var(--fg-muted)]">
              <div><strong>Name:</strong> {parsedPreview.name ?? '—'}</div>
              <div><strong>Email:</strong> {parsedPreview.email ?? '—'}</div>
              <div><strong>Phone:</strong> {parsedPreview.phone ?? '—'}</div>
              <div><strong>City:</strong> {parsedPreview.city ?? '—'}</div>
              <div><strong>Batch / CGPA:</strong> {parsedPreview.batch ?? '—'} / {parsedPreview.cgpa ?? '—'}</div>
              <div><strong>Skills found:</strong> {parsedPreview.skills.join(', ') || '—'}</div>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                onClick={applyParsedResume}
                className="px-3 py-1.5 rounded-lg bg-[var(--brand)] text-[var(--brand-fg)] font-semibold"
              >
                Apply to Master Profile
              </button>
              <button
                onClick={() => setParsedPreview(null)}
                className="px-3 py-1.5 rounded-lg border border-[var(--border)]"
              >
                Discard
              </button>
            </div>
          </div>
        )}
      </div>

      <CloudResumeVault onToast={onToast} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Personal & Academic Info */}
        <div className="card-elevated rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-semibold">Personal & Academic Details</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {(
              [
                ['Full Name', 'name'],
                ['Email', 'email'],
                ['Phone', 'phone'],
                ['Current City', 'city'],
                ['College & Degree', 'college'],
                ['CGPA', 'cgpa'],
                ['GitHub URL', 'github'],
                ['LinkedIn URL', 'linkedin'],
                ['Expected CTC', 'expectedCtc'],
                ['Availability / Notice', 'notice'],
              ] as const
            ).map(([label, key]) => (
              <label key={key} className={`space-y-1 ${key === 'college' ? 'sm:col-span-2' : ''}`}>
                <span className="text-[var(--fg-subtle)]">{label}</span>
                <input
                  type="text"
                  value={draft[key] ?? ''}
                  onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] text-xs focus:outline-none focus:border-[var(--brand)]"
                />
              </label>
            ))}
            <label className="space-y-1">
              <span className="text-[var(--fg-subtle)]">Graduation Batch</span>
              <select
                value={draft.batch}
                onChange={(e) => setDraft({ ...draft, batch: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] text-xs"
              >
                <option value="2025">2025</option>
                <option value="2026">2026</option>
                <option value="2027">2027</option>
              </select>
            </label>
          </div>
          <button
            onClick={saveBasic}
            className="px-3.5 py-1.5 rounded-lg bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] text-xs font-semibold"
          >
            Save Profile Vault
          </button>
        </div>

        {/* Verified Skills Matrix */}
        <div className="card-elevated rounded-2xl p-4 space-y-3">
          <div>
            <h3 className="text-sm font-semibold">Verified Skills Matrix</h3>
            <p className="text-xs text-[var(--fg-subtle)]">
              Only skills listed here are permitted inside tailored resumes.
            </p>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newSkill}
              onChange={(e) => setNewSkill(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') addSkill();
              }}
              placeholder="Add verified skill (e.g. Docker, Redis, Java)..."
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] text-xs focus:outline-none focus:border-[var(--brand)]"
            />
            <button
              onClick={addSkill}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>
          {profile.skills.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg)]/50 p-4 text-center text-xs text-[var(--fg-subtle)]">
              No verified skills added yet. Type a skill above or tap a quick-add chip below.
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {profile.skills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--surface-muted)] border border-[var(--border)] text-xs font-medium"
                >
                  {skill}
                  <button
                    onClick={() => removeSkill(skill)}
                    className="text-[var(--fg-subtle)] hover:text-[var(--danger)]"
                    aria-label={`Remove ${skill}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
          <div className="pt-2 border-t border-[var(--border)] space-y-1.5">
            <div className="text-[11px] font-medium text-[var(--fg-subtle)]">Quick-add common skills:</div>
            <div className="flex flex-wrap gap-1.5">
              {['TypeScript', 'React', 'Node.js', 'Python', 'SQL', 'DSA', 'Git', 'Docker', 'AWS'].filter(
                (s) => !profile.skills.some((existing) => existing.toLowerCase() === s.toLowerCase())
              ).map((skill) => (
                <button
                  key={skill}
                  type="button"
                  onClick={() => {
                    onUpdateProfile({ ...profile, skills: [...profile.skills, skill] });
                    onToast(`Added "${skill}" to Verified Skills!`);
                  }}
                  className="px-2 py-0.5 rounded-full border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--brand)] hover:text-[var(--brand)] text-[11px] font-medium transition"
                >
                  + {skill}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Master Experience / Projects Pool */}
        <div className="lg:col-span-2 card-elevated rounded-2xl p-4 space-y-4">
          <div>
            <h3 className="text-sm font-semibold">Master Projects & Experience Pool</h3>
            <p className="text-xs text-[var(--fg-subtle)]">
              Store every real project once — DriveRadar ranks the best ones for each JD.
            </p>
          </div>

          {profile.projects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg)]/50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <div className="font-semibold text-[var(--fg-muted)]">No projects saved yet</div>
                <p className="text-[var(--fg-subtle)]">
                  Add your real GitHub or college projects below so Resume Tailor ranks them by JD fit.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const sample = {
                    id: `p_${Date.now()}`,
                    name: 'DriveRadar Career Co-Pilot',
                    stack: ['TypeScript', 'Next.js', 'PostgreSQL', 'Tailwind'],
                    bullets: [
                      'Built a full-stack job radar syncing 77 live verified sources with Postgres RLS and AI resume tailoring.',
                    ],
                  };
                  const updated = { ...profile, projects: [sample] };
                  onUpdateProfile(updated);
                  setDraft(updated);
                  onToast('Loaded sample project — open Resume Tailor to see JD ranking!');
                }}
                className="px-3 py-1.5 rounded-lg border border-[var(--brand)]/40 bg-[var(--brand-soft)]/30 hover:bg-[var(--brand-soft)]/60 text-[var(--brand)] font-semibold whitespace-nowrap shrink-0 transition"
              >
                + Load Sample Project
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {profile.projects.map((proj) => (
                <div key={proj.id} className="p-3 rounded-lg bg-[var(--bg)] border border-[var(--border)] space-y-1.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold">{proj.name}</div>
                    <button
                      onClick={() => {
                        const updated = {
                          ...profile,
                          projects: profile.projects.filter((p) => p.id !== proj.id),
                        };
                        onUpdateProfile(updated);
                        setDraft(updated);
                        onToast(`Removed "${proj.name}" from Master Vault.`);
                      }}
                      className="text-[var(--fg-subtle)] hover:text-[var(--danger)] shrink-0"
                      aria-label={`Remove ${proj.name}`}
                      title="Delete project"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="font-mono text-[var(--fg-subtle)]">{proj.stack.join(' · ')}</div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[var(--fg-muted)]">
                    {proj.bullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-[var(--border)] grid grid-cols-1 md:grid-cols-12 gap-2.5 text-xs">
            <input
              type="text"
              value={newProjName}
              onChange={(e) => setNewProjName(e.target.value)}
              placeholder="New project title..."
              className="md:col-span-3 px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]"
            />
            <input
              type="text"
              value={newProjStack}
              onChange={(e) => setNewProjStack(e.target.value)}
              placeholder="Tech stack (comma separated)"
              className="md:col-span-3 px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]"
            />
            <input
              type="text"
              value={newProjBullet}
              onChange={(e) => setNewProjBullet(e.target.value)}
              placeholder="Measurable impact bullet..."
              className="md:col-span-4 px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]"
            />
            <button
              onClick={addProject}
              className="md:col-span-2 px-3 py-1.5 rounded-lg bg-[var(--surface-muted)] hover:bg-[var(--brand)] hover:text-[var(--brand-fg)] border border-[var(--border)] font-semibold transition"
            >
              + Add Project
            </button>
          </div>
        </div>
      </div>

      {/* Privacy & Data Controls (DPDP Ready) */}
      <div className="card-elevated rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <h3 className="text-sm font-semibold">Privacy & Data Controls (Local Mode)</h3>
          <p className="text-[var(--fg-subtle)]">
            Your Master Profile, tracker snapshots, and prep checklist stay in your browser. Export or wipe anytime (India DPDP-ready).{' '}
            <Link href="/privacy" className="text-[var(--brand)] hover:underline">Privacy Policy</Link>
            {' · '}
            <Link href="/terms" className="text-[var(--brand)] hover:underline">Terms</Link>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={onExportData}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-muted)] font-semibold transition"
          >
            <Download className="w-3.5 h-3.5" />
            Export My Data (JSON)
          </button>
          <button
            onClick={onDeleteAllData}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--danger)]/40 text-[var(--danger)] hover:bg-[var(--danger)]/10 font-semibold transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete All Local Data
          </button>
        </div>
      </div>
    </div>
  );
}
