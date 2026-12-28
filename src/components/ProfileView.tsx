'use client';

import { useState } from 'react';
import { Plus, X, Zap } from 'lucide-react';
import type { MasterProfile, ProjectItem } from '@/lib/types';

interface ProfileViewProps {
  profile: MasterProfile;
  onUpdateProfile: (profile: MasterProfile) => void;
  onOpenAutofillPreview: () => void;
  onToast: (msg: string) => void;
}

export function ProfileView({
  profile,
  onUpdateProfile,
  onOpenAutofillPreview,
  onToast,
}: ProfileViewProps) {
  const [draft, setDraft] = useState<MasterProfile>(profile);
  const [newSkill, setNewSkill] = useState('');
  const [newProjName, setNewProjName] = useState('');
  const [newProjStack, setNewProjStack] = useState('');
  const [newProjBullet, setNewProjBullet] = useState('');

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
      <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Fill Once, Reuse Everywhere</h2>
          <p className="text-xs text-[var(--fg-subtle)]">
            Updating your Verified Skills Matrix recalculates match % across Live Radar and Resume Tailor immediately.
          </p>
        </div>
        <button
          onClick={onOpenAutofillPreview}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] text-xs font-semibold transition"
        >
          <Zap className="w-3.5 h-3.5" />
          Preview 1-Click Autofill
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Personal & Academic Info */}
        <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-3">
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
        <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-3">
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
        </div>

        {/* Master Experience / Projects Pool */}
        <div className="lg:col-span-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-4">
          <div>
            <h3 className="text-sm font-semibold">Master Projects & Experience Pool</h3>
            <p className="text-xs text-[var(--fg-subtle)]">
              Store every real project once — DriveRadar ranks the best ones for each JD.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {profile.projects.map((proj) => (
              <div key={proj.id} className="p-3 rounded-lg bg-[var(--bg)] border border-[var(--border)] space-y-1.5 text-xs">
                <div className="font-semibold">{proj.name}</div>
                <div className="font-mono text-[var(--fg-subtle)]">{proj.stack.join(' · ')}</div>
                <ul className="list-disc pl-4 space-y-0.5 text-[var(--fg-muted)]">
                  {proj.bullets.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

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
    </div>
  );
}
