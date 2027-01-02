# DriveRadar

**Don't just browse jobs — tailor truthfully, rank semantically, apply fast, and never miss an OA deadline.**  
India-first AI Career Co-Pilot & Live Opportunity Radar for engineering students and freshers — unifying **77 live verified sources** (ATS boards + free public remote APIs), real interactive India hiring maps (including live **Google Map** embed), zero-hallucination **Gemini AI** resume tailoring & **LaTeX (`.tex`)** export, **Gemini Embeddings** semantic job ranking, hiring-email scam/bond trap detection, zero-OAuth **Gmail Auto-Sync Apps Script**, a snapshot-aware **AI Mock Interviewer**, a **7-Day Skill Sprint Planner**, and automated daily Telegram alerts.

- **Live Production:** [https://driveradar-nine.vercel.app/](https://driveradar-nine.vercel.app/)
- **Telegram Alerts Channel:** [t.me/driveradar_jobs_live](https://t.me/driveradar_jobs_live)
- **CI Status:** ![CI](https://github.com/vinay7376/driveradar/actions/workflows/ci.yml/badge.svg)

---

## System Architecture

```mermaid
flowchart LR
  subgraph Client["Client (Desktop, Tablet, Mobile & iOS Safari)"]
    UI["Next.js 16 App Router UI\n(Collapsible Icon-Rail · Drawer · Bottom Nav)"]
    EXT["Chrome Extension MV3\n(Greenhouse · Lever · Ashby · Workday · Forms)"]
    VA["Vercel Analytics\n& Speed Insights"]
  end

  subgraph Edge["Vercel Serverless (Next.js 16.5 · TypeScript strict)"]
    ATS["GET /api/ats-sync\n(77 Live Sources · Batched · Dedup)"]
    AI["Shared Gemini Client\n(gemini-3.5-flash-lite → gemini-3.8-flash)"]
    EMB["POST /api/semantic-match\n(gemini-embedding-001 · 768-dim · Cosine)"]
    MAIL["POST /api/email-intel\n(Scam/Bond Detector + AI)"]
    MOCK["POST /api/mock-interview\n(Snapshot-Aware Q&A + Rubric)"]
    ASST["POST /api/ai-assistant\n(7-Day Sprint + Portal Answers)"]
    ALERTS["POST /api/alerts/send\n(CRON_SECRET · 8:45 AM IST)"]
  end

  subgraph Data["External & Cloud Services"]
    SUPA["Supabase Postgres (ap-south-1)\n9 Tables · 4 Migrations · RLS"]
    AUTH["Supabase Auth\n(Google OAuth + Magic Link · Fast Cookie Path)"]
    STOR["Supabase Private Storage\n(resumes bucket · Signed URLs)"]
    GEM["Google Gemini Developer API"]
    TG["Telegram Bot API\n(@driveradar_jobs_live)"]
    GMAP["Live Maps\n(OSM · Esri Satellite · Google Map Embed)"]
  end

  UI --> ATS & AI & EMB & MAIL & MOCK & ASST
  UI --> AUTH & GMAP & VA
  EXT -. "1-Click Profile JSON Sync" .-> UI
  ATS --> SUPA
  AI & MAIL & MOCK & ASST --> GEM
  EMB --> GEM
  UI --> STOR
  ALERTS --> TG & SUPA
```

---

## End-to-End Student Flow

```mermaid
flowchart TD
  A["1. Discover on Live Radar\n(312+ Real ATS Jobs · Freshness 1h–30d · 24-card pagination)"] --> B["2. Semantic AI Rank\n(gemini-embedding-001 · React ↔ Next.js · Postgres ↔ SQL)"]
  B --> C["3. Verify Eligibility & Map\n(Batch/CGPA Rules · Street / Satellite / Dark / Google Map)"]
  C --> D["4. Tailor Truthfully\n(ATS PDF · LaTeX .tex / Overleaf · Diff · Direct Gmail/mailto · Form Answers)"]
  D --> E["5. Apply & Save Snapshot\n(MV3 Extension Preview + 1-Click Field Copy)"]
  E --> F["6. Track & Analyze Emails\n(6-Stage Kanban · Scam/Bond Trap Detector · .ics Calendar)"]
  F --> G["7. Prepare & Close Gaps\n(Snapshot-Aware AI Mock Interviewer · Skill Gap Matrix · 7-Day Sprint)"]
```

---

## Core Features

- **Live Opportunity Radar (`src/components/RadarView.tsx`)**
  - Syncs verified, fresher-friendly tech roles from **62 public ATS boards** across **Greenhouse, Lever & Ashby** (`GET /api/ats-sync`, bounded batching, India-city prioritization, double-encoded HTML cleanup, strict non-tech/senior filtering, cross-source deduplication).
  - **Freshness filter** (`Any Time`, `1h`, `24h`, `7d`, `30d`), **Work Mode / Batch / City / Sort (`Match` / `Newest`)**, and **24-card progressive pagination** for fast rendering.
  - **`AI Rank` (Gemini Embeddings):** Real cosine similarity ranking using **`gemini-embedding-001`** (`768-dim`, L2-normalized, calibrated `0.76–0.86` scale, in-memory cache + smart cluster fallback).
- **Real Interactive India Hiring Map (`src/components/IndiaLeafletMap.tsx`)**
  - 4 real map layers: **OpenStreetMap Street**, **Esri Satellite + Labels**, **watermark-free OSM Dark Mode**, and a **live Google Map embed** (zero API key needed).
  - Auto `invalidateSize()` on layer switch, radial hub labels across 8 Indian tech hubs (`Bengaluru`, `Hyderabad`, `Pune`, `Noida / NCR`, `Chennai`, `Mumbai`, `Indore`, `Jaipur`).
- **Truthful AI Resume Tailor + LaTeX (`.tex`) (`src/components/TailorView.tsx`, `src/lib/latex-resume.ts`)**
  - **5 Tabs:** `ATS Resume` (single-column PDF export via `@react-pdf/renderer`), **`Original vs Tailored`** diff (`+X% ATS Lift`), **`LaTeX (.tex)`** (`Copy`, `Download .tex`, `Open Overleaf`), **`Apply Email`** (1-click `mailto:` / `Send via Gmail`), and **`Form Answers`** (**AI Custom Application Question Writer** grounded strictly in verified profile facts).
- **Email Intelligence + Scam & Bond Trap Detector (`src/components/EmailIntelView.tsx`)**
  - Powered by **Gemini AI + deterministic safety floor** (a `danger` fee/UPI scam can never be downgraded).
  - Flags registration/training fees, UPI deposits, urgency pressure, service bonds, original document retention, unpaid traps, WhatsApp-only hiring, and personal `@gmail.com` senders.
  - Semantic red-flag deduplication, `Save Warning to Tracker` protection, **`Find OA Mails in Gmail`**, **`.ics` Calendar Reminder**, and **`Reply in Gmail`**.
- **6-Stage Tracker & Snapshot-Aware AI Mock Interviewer (`src/components/TrackerView.tsx`, `src/components/MockInterviewPanel.tsx`)**
  - Kanban board (`Saved → Applied → OA / Test → Interview → Offer → Closed`) with immutable JD/summary/project snapshots.
  - **`Start Mock Round`** inside every `SnapshotModal` generates **5 tailored questions** (`Architecture`, `Debugging`, `Core JD`, `Scale`, `Behavioral`) and scores typed answers (`1–10`, `Strong / Good / Needs Depth`, `What Worked`, `How to Improve`, `Stronger Answer Outline`).
- **Skill Gaps Priority Matrix & AI 7-Day Sprint Planner (`src/components/PrepView.tsx`)**
  - Tiered demand matrix (`High Impact`, `Strong Boost`, `Good to Have`) with exact live role estimates.
  - **`Generate 7-Day Sprint`** creates a balanced 3-column + full-width Day 7 plan with per-day and bulk **`Add All 7 Days`** Checklist buttons.
- **Responsive Shell, Account Speed & Master Profile Vault**
  - Desktop **collapsible icon-rail sidebar** (`256px ↔ 72px`, persisted), mobile/tablet **slide-over drawer** + **thumb bottom quick-nav bar**, and **iOS Safari safe-area** (`viewportFit: 'cover'`, `100dvh`, auto-zoom prevention).
  - **Instant Account modal** (`0ms` render + fast cookie check in `src/lib/auth-user.ts` + timeouts), guest-safe `CloudResumeVault` (zero 401 console errors), proportional **`Profile Ready %`** scoring.
- **Live Postgres SEO Directories & Automated Daily Alerts**
  - Live Partial-Prerendered pages: `/companies`, `/roles` + 8 `/roles/[slug]`, 8 `/city/[slug]`, `/walk-ins`, `/sitemap.xml`, `/robots.txt`.
  - GitHub Actions cron (`.github/workflows/daily-alerts.yml`, **8:45 AM IST**) broadcasts 10 fresh roles daily to **`t.me/driveradar_jobs_live`**.
- **Observability & Chrome Extension MV3**
  - `@vercel/analytics` + `@vercel/speed-insights` live in `src/app/layout.tsx`.
  - Unpacked MV3 extension in `extension/` with `pnpm extension:pack` release packager (`dist/driveradar-extension-mv3.zip`).

---

## AI Models Used

| Capability | Model | Why |
| :--- | :--- | :--- |
| Text / JSON AI (`src/lib/gemini-client.ts`) | **`gemini-3.5-flash-lite`** (primary) → **`gemini-3.8-flash`** (fallback) | Fastest GA Flash-Lite latency + latest GA Flash workhorse fallback on `404`/`429`/`5xx` |
| Semantic Job Matching (`src/lib/semantic-match.ts`) | **`gemini-embedding-001`** (`768-dim`, L2-normalized) | Official text-only batch embedding model (`taskType: 'SEMANTIC_SIMILARITY'`) |
| Custom Override | `GEMINI_MODEL` env var (optional) | Prepended automatically ahead of default fallback chain |

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| Framework | Next.js 16.5 (App Router, Turbopack, `cacheComponents`), React 19, TypeScript (`strict`) |
| Styling & Maps | Tailwind CSS v4, `lucide-react`, Leaflet 1.9.4 + Google Maps Live Embed |
| Database & Auth | Supabase PostgreSQL (`ap-south-1`), Drizzle ORM (9 tables, 4 migrations, RLS), `@supabase/ssr` |
| AI & Embeddings | Google Gemini API (`gemini-3.5-flash-lite`, `gemini-3.8-flash`, `gemini-embedding-001`) + Zod v4 |
| Documents | `@react-pdf/renderer`, LaTeX (`.tex`) exporter, `unpdf` + `mammoth` |
| Observability & CI | Vercel Analytics & Speed Insights, Vitest (**30 files / 110 tests**), ESLint (`--max-warnings 0`), GitHub Actions |

---

## Local Development

```bash
pnpm install
pnpm dev
```

Verify locally:

```bash
pnpm test:run
pnpm typecheck
pnpm lint
pnpm build
pnpm extension:pack
```

---

## Environment Variables

Required for full production functionality (never commit secrets):

- `DATABASE_URL` — Supabase PostgreSQL Transaction Pooler URL (`port 6543`)
- `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_URL` — Supabase project URL
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — Supabase browser-safe publishable key
- `SUPABASE_SERVICE_ROLE_KEY` — Server-only privileged key
- `GEMINI_API_KEY` — Enables live Gemini AI across Tailor, Email Intel, Mock Interviewer, Sprint Planner, Form Answers & Semantic Match

Optional:

- `GEMINI_MODEL` — Override primary Gemini text model (defaults to `gemini-3.5-flash-lite` → `gemini-3.8-flash`)
- `CRON_SECRET` — Bearer token guarding `POST /api/alerts/send` (also stored in GitHub Actions Secrets)
- `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID` — Automated Telegram channel broadcasts (`@driveradar_jobs_live`)
- `RESEND_API_KEY` & `ALERT_TO_EMAIL` — Daily email digest broadcasts

---

## Roadmap (Next Steps)

- **Supabase `pgvector` Persistent Embeddings:** Store job & resume vectors in Postgres for instant full-corpus semantic search at 10,000+ jobs.
- **Community Interview Experience RAG:** Student-submitted OA & interview questions indexed by company/role.
- **Resend Email Digests:** Add `RESEND_API_KEY` to enable automated daily email broadcasts alongside Telegram.
- **Chrome Web Store Publish + Playwright E2E:** Package MV3 extension for public install and automate critical user-flow tests in CI.
- **Google Search Console + Product Events (PostHog):** Track SEO impressions and feature-level funnel metrics as traffic scales.
