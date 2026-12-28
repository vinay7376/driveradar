'use client';

import { useState } from 'react';
import { Loader2, Rocket, X } from 'lucide-react';
import { buildJobFromFounderPost } from '@/lib/founder-post';
import { KNOWN_CITIES } from '@/lib/parser';
import type { JobOpportunity, WorkMode } from '@/lib/types';

export function FounderPostModal({
  onClose,
  onPublished,
}: {
  onClose: () => void;
  onPublished: (job: JobOpportunity, flaggedNonTech: boolean) => void;
}) {
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [postType, setPostType] = useState<'startup' | 'walkin' | 'campus'>('startup');
  const [city, setCity] = useState<string>('Bengaluru');
  const [workMode, setWorkMode] = useState<WorkMode>('Hybrid');
  const [ctc, setCtc] = useState('');
  const [batch, setBatch] = useState('2026');
  const [skillsText, setSkillsText] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [applyUrl, setApplyUrl] = useState('');
  const [teamSize, setTeamSize] = useState('');
  const [venue, setVenue] = useState('');
  const [driveDate, setDriveDate] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const payload = {
      company,
      role,
      postType,
      city,
      workMode,
      ctc,
      batches: batch.split(',').map((b) => b.trim()).filter(Boolean),
      skillsText,
      contactEmail,
      applyUrl: applyUrl.trim() || undefined,
      teamSize: postType === 'startup' ? teamSize : undefined,
      venue: postType === 'walkin' ? venue : undefined,
      driveDate: postType === 'walkin' ? driveDate : undefined,
      description,
    };

    try {
      const res = await fetch('/api/founder-post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const raw = await res.text();
      let data: { job?: JobOpportunity; autoFlaggedNonTech?: boolean; error?: string } | null = null;
      try {
        data = JSON.parse(raw) as { job?: JobOpportunity; autoFlaggedNonTech?: boolean; error?: string };
      } catch {
        data = null;
      }

      if (res.ok && data?.job) {
        onPublished(data.job, Boolean(data.autoFlaggedNonTech));
        onClose();
        return;
      }

      if (res.status === 400 && data?.error) {
        setError(data.error);
        return;
      }

      // Safe fallback using shared Zod-validated builder when proxy blocks POST.
      const localJob = buildJobFromFounderPost(payload);
      onPublished(localJob, !localJob.isTech);
      onClose();
    } catch (err) {
      try {
        const localJob = buildJobFromFounderPost(payload);
        onPublished(localJob, !localJob.isTech);
        onClose();
      } catch (inner) {
        setError(inner instanceof Error ? inner.message : err instanceof Error ? err.message : 'Invalid fields.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-5 space-y-3.5 text-xs"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[var(--brand)] font-semibold">
              <Rocket className="w-3.5 h-3.5" />
              Founder / T&P Quick-Post
            </div>
            <h3 className="text-sm font-bold mt-0.5">Publish a Verified Startup Role or Walk-In Drive in 1 Min</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--surface-muted)]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <label className="space-y-1">
            <span className="text-[var(--fg-subtle)]">Company / Startup Name *</span>
            <input required value={company} onChange={(e) => setCompany(e.target.value)} placeholder="e.g. TinyStack AI"
              className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]" />
          </label>
          <label className="space-y-1">
            <span className="text-[var(--fg-subtle)]">Role Title *</span>
            <input required value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. Junior Backend Engineer"
              className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]" />
          </label>
          <label className="space-y-1">
            <span className="text-[var(--fg-subtle)]">Post Type</span>
            <select value={postType} onChange={(e) => setPostType(e.target.value as 'startup' | 'walkin' | 'campus')}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
              <option value="startup">Early-Stage Startup (3–50)</option>
              <option value="walkin">Live Walk-In Drive</option>
              <option value="campus">Off / On-Campus Drive</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[var(--fg-subtle)]">City</span>
            <select value={city} onChange={(e) => setCity(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
              {KNOWN_CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[var(--fg-subtle)]">Work Mode</span>
            <select value={workMode} onChange={(e) => setWorkMode(e.target.value as WorkMode)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
              <option value="Hybrid">Hybrid</option>
              <option value="On-Site">On-Site</option>
              <option value="Remote">Remote</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[var(--fg-subtle)]">CTC / Stipend *</span>
            <input required value={ctc} onChange={(e) => setCtc(e.target.value)} placeholder="e.g. 8–12 LPA or ₹30k/mo"
              className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]" />
          </label>
          <label className="space-y-1">
            <span className="text-[var(--fg-subtle)]">Eligible Batch(es) *</span>
            <input required value={batch} onChange={(e) => setBatch(e.target.value)} placeholder="2026, 2025"
              className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]" />
          </label>
          <label className="space-y-1">
            <span className="text-[var(--fg-subtle)]">Founder / HR Email *</span>
            <input required type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="founder@startup.in"
              className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]" />
          </label>
        </div>

        {postType === 'startup' && (
          <label className="space-y-1 block">
            <span className="text-[var(--fg-subtle)]">Team Size (optional)</span>
            <input value={teamSize} onChange={(e) => setTeamSize(e.target.value)} placeholder="e.g. 6 employees"
              className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]" />
          </label>
        )}

        {postType === 'walkin' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="text-[var(--fg-subtle)]">Walk-In Date & Time</span>
              <input value={driveDate} onChange={(e) => setDriveDate(e.target.value)} placeholder="Sat, 9 Jan · 10 AM"
                className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]" />
            </label>
            <label className="space-y-1">
              <span className="text-[var(--fg-subtle)]">Venue Address</span>
              <input value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="TechPark Sector 62..."
                className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]" />
            </label>
          </div>
        )}

        <label className="space-y-1 block">
          <span className="text-[var(--fg-subtle)]">Official Apply URL (optional, https://)</span>
          <input type="url" value={applyUrl} onChange={(e) => setApplyUrl(e.target.value)} placeholder="https://company.in/careers/role"
            className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]" />
        </label>

        <label className="space-y-1 block">
          <span className="text-[var(--fg-subtle)]">Required Skills (comma separated) *</span>
          <input required value={skillsText} onChange={(e) => setSkillsText(e.target.value)} placeholder="TypeScript, Next.js, PostgreSQL, Docker"
            className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]" />
        </label>

        <label className="space-y-1 block">
          <span className="text-[var(--fg-subtle)]">Short Role Description * (Auto-screened for BPO/sales traps)</span>
          <textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what the student will build and the interview steps..."
            className="w-full px-2.5 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)]" />
        </label>

        {error && <div className="text-[var(--danger)] font-medium">{error}</div>}

        <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-lg border border-[var(--border)]">Cancel</button>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[var(--brand)] text-[var(--brand-fg)] font-semibold disabled:opacity-60"
          >
            {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Publish to Live Radar
          </button>
        </div>
      </form>
    </div>
  );
}
