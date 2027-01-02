# DriveRadar

**Don't just browse jobs — tailor truthfully, apply fast, and never miss an OA deadline.**  
India-first AI Career Co-Pilot & Live Opportunity Radar for engineering students and freshers — unifying **62 verified live ATS boards**, real interactive India hiring maps, zero-hallucination AI resume tailoring, hiring-email intelligence, and automated daily job alerts.

- **Live Production:** [https://driveradar-nine.vercel.app/](https://driveradar-nine.vercel.app/)
- **CI Status:** ![CI](https://github.com/vinay7376/driveradar/actions/workflows/ci.yml/badge.svg)

---

## Core Features

- **Live Opportunity Radar (`src/components/RadarView.tsx`)**
  - Pulls verified, fresher-friendly tech roles from **62 healthy public ATS boards** across **Greenhouse, Lever & Ashby** (`GET /api/ats-sync`, batched fetching, India-city prioritization, non-coding & senior role exclusion, cross-source deduplication).
  - Scannable cards with relative freshness (`2h ago`, `3d ago`), `Verified ATS` badge, **Work Mode / Batch / City / Sort (`Match` / `Newest`)** filters, live loading skeleton, and **Eligibility Engine** (`src/lib/eligibility.ts`).
- **Real Interactive India Hiring Map (`src/components/IndiaLeafletMap.tsx`)**
  - Leaflet 1.9.4 with **3 real basemap layers**: **OpenStreetMap Street**, **Esri World Imagery Satellite + Labels**, and **watermark-free OSM Dark Mode**.
  - Non-overlapping radial labels across 8 Indian tech hubs (`Bengaluru`, `Hyderabad`, `Pune`, `Noida / NCR`, `Chennai`, `Mumbai`, `Indore`, `Jaipur`), metric scale bar, and direct Google Maps links.
- **Truthful AI Resume Tailor + Side-by-Side Diff (`src/components/TailorView.tsx`)**
  - Zero-hallucination tailoring powered by **Gemini** (`/api/tailor`) with strict deterministic guardrail — missing JD skills go to Prep Gaps, never invented.
  - **`Original vs Tailored`** comparison tab showing exact **ATS Lift**, **What Changed**, and **Prioritized vs Still Missing** skills, plus real single-column **ATS PDF export** (`POST /api/resume-pdf`).
- **Master Profile & Private Cloud Resume Vault (`src/components/ProfileView.tsx`, `src/components/CloudResumeVault.tsx`)**
  - Upload **`.pdf`, `.docx`, `.txt`, or `.md`** resumes (5 MB cap + magic-byte validation), 1-click quick-add skill chips, 1-click sample project loader, and private **Supabase Storage (`ap-south-1` Mumbai)** with owner-only RLS & signed download links.
- **Email Intelligence & Daily Alerts Engine**
  - **`EmailIntelView`** (`POST /api/email-intel`): Classifies OA invites, interviews, offers, rejections & drives; extracts deadlines, safe links & approval-required reply drafts; 1-click save to Tracker + sample OA/interview buttons.
  - **`AlertsModal` + API** (`GET /api/alerts/digest`, `POST /api/alerts/send`): Generates ready-to-broadcast **WhatsApp / Telegram / Email** digests and supports `CRON_SECRET`-protected automated daily sending via `.github/workflows/daily-alerts.yml` (8:45 AM IST).
- **Live Postgres SEO Directories**
  - Public, Partial-Prerendered pages backed by **live PostgreSQL** (zero demo data): [`/companies`](/companies), [`/roles`](/roles) + 8 `/roles/[slug]` tracks, 8 `/city/[slug]` hubs, [`/walk-ins`](/walk-ins), `/sitemap.xml`, and `/robots.txt`.
- **6-Stage Application Tracker & Skill Gaps Hub**
  - Kanban board (`Saved → Applied → OA / Test → Interview → Offer → Closed`) with immutable JD/email snapshots, callback rate, daily prep checklist progress bar, and DPDP JSON export/wipe.
- **Chrome Extension MV3 Beta (`extension/`)**
  - Loadable unpacked MV3 extension with **1-click Master Profile JSON sync** and `pnpm extension:pack` release packager (`dist/driveradar-extension-mv3.zip`).

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| Framework | Next.js 16 (App Router, Turbopack, `cacheComponents`), React 19, TypeScript (`strict`) |
| Styling & Maps | Tailwind CSS v4 (Obsidian & Royal Cobalt theme), `lucide-react`, Leaflet 1.9.4 |
| Database & Auth | Supabase PostgreSQL (`ap-south-1`), Drizzle ORM (9 tables, 4 migrations, hardened RLS), `@supabase/ssr` (Magic Link + Google OAuth), private Storage bucket |
| Validation & AI | Zod v4, Gemini API (`GEMINI_API_KEY`) with truthfulness guardrail |
| Documents | `@react-pdf/renderer` (PDF export), `unpdf` + `mammoth` (PDF/DOCX import) |
| Testing & CI | Vitest (26 files / 95 tests), ESLint (`--max-warnings 0`), GitHub Actions CI + Daily Alerts cron |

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
- `SUPABASE_SERVICE_ROLE_KEY` — Server-only privileged key (never expose to client)
- `GEMINI_API_KEY` — Optional; enables live Gemini polish on `/api/tailor`

Optional for automated daily alerts (`POST /api/alerts/send`):

- `CRON_SECRET` — Bearer token guarding `/api/alerts/send` (also add in GitHub Actions Secrets for `.github/workflows/daily-alerts.yml`)
- `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID` — For Telegram channel broadcasts
- `RESEND_API_KEY` & `ALERT_TO_EMAIL` — For daily email digests
