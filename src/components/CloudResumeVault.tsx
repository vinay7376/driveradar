'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Cloud, Download, FileText, Lock, RefreshCw, Upload } from 'lucide-react';

interface CloudResumeItem {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  downloadUrl: string | null;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function CloudResumeVault({ onToast }: { onToast: (msg: string) => void }) {
  const [status, setStatus] = useState<'loading' | 'unauth' | 'ready' | 'error'>('loading');
  const [items, setItems] = useState<CloudResumeItem[]>([]);
  const [uploading, setUploading] = useState(false);

  const loadResumes = useCallback(async () => {
    setStatus('loading');
    try {
      const sessionRes = await fetch('/api/v1/auth/session');
      if (!sessionRes.ok) {
        setStatus('unauth');
        setItems([]);
        return;
      }
      const sessionData = (await sessionRes.json().catch(() => null)) as { authenticated?: boolean } | null;
      if (!sessionData?.authenticated) {
        setStatus('unauth');
        setItems([]);
        return;
      }

      const res = await fetch('/api/v1/resumes');
      if (res.status === 401) {
        setStatus('unauth');
        setItems([]);
        return;
      }
      if (!res.ok) {
        setStatus('error');
        return;
      }
      const data = (await res.json()) as { items?: CloudResumeItem[] };
      setItems(Array.isArray(data.items) ? data.items : []);
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadResumes();
    });
    return () => {
      active = false;
    };
  }, [loadResumes]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      onToast('File exceeds the 5 MB cloud upload limit.');
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/v1/resumes', {
        method: 'POST',
        body: formData,
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        onToast(data?.error ?? `Cloud upload failed (HTTP ${res.status}).`);
        return;
      }
      onToast(`Saved "${file.name}" privately to Cloud Resume Vault!`);
      await loadResumes();
    } catch {
      onToast('Network error while uploading resume.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="card-elevated rounded-2xl p-4 sm:p-5 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] flex items-center justify-center shrink-0">
            <Cloud className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold">Private Cloud Resume Vault</h3>
            <p className="text-[var(--fg-subtle)]">
              Encrypted Supabase Storage (<code className="font-mono text-[11px]">ap-south-1</code> Mumbai) — owner-only RLS with signed download links.
            </p>
          </div>
        </div>

        {status === 'ready' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadResumes()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)] font-medium transition"
              title="Refresh signed download links"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
            <label
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--brand)] text-[var(--brand-fg)] font-semibold transition ${
                uploading ? 'opacity-60 cursor-wait' : 'hover:bg-[var(--brand-hover)] cursor-pointer'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              {uploading ? 'Uploading...' : 'Save Resume to Cloud'}
              <input
                type="file"
                accept=".pdf,.docx,.txt,.md"
                disabled={uploading}
                onChange={handleUpload}
                className="hidden"
              />
            </label>
          </div>
        )}
      </div>

      {status === 'loading' && (
        <div className="p-3 rounded-xl bg-[var(--surface-muted)]/60 border border-[var(--border)] text-[var(--fg-subtle)]">
          Checking cloud resume vault…
        </div>
      )}

      {status === 'unauth' && (
        <div className="p-3.5 rounded-xl bg-[var(--surface-muted)]/60 border border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[var(--fg-muted)]">
            <Lock className="w-4 h-4 text-[var(--brand)] shrink-0" />
            <span>Sign in to securely store and download your resumes across devices.</span>
          </div>
          <Link
            href="/login"
            className="px-3 py-1.5 rounded-lg bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] font-semibold transition"
          >
            Sign In →
          </Link>
        </div>
      )}

      {status === 'error' && (
        <div className="p-3 rounded-xl bg-[var(--danger)]/10 border border-[var(--danger)]/30 text-[var(--danger)]">
          Could not reach cloud resume vault right now. Please refresh in a moment.
        </div>
      )}

      {status === 'ready' && items.length === 0 && (
        <div className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--fg-subtle)]">
          No resumes saved in your private cloud vault yet. Upload a <code>.pdf</code>, <code>.docx</code>, <code>.txt</code>, or <code>.md</code> file (max 5 MB).
        </div>
      )}

      {status === 'ready' && items.length > 0 && (
        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="w-4 h-4 text-[var(--brand)] shrink-0" />
                <div className="min-w-0">
                  <div className="font-semibold truncate">{item.fileName}</div>
                  <div className="text-[11px] text-[var(--fg-subtle)]">
                    {formatBytes(item.sizeBytes)} · Uploaded {formatShortDate(item.createdAt)}
                  </div>
                </div>
              </div>
              {item.downloadUrl ? (
                <a
                  href={item.downloadUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] font-semibold text-[var(--brand)] transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </a>
              ) : (
                <span className="text-[11px] text-[var(--fg-subtle)]">Link unavailable</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
