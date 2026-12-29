# DriveRadar

**Stop Applying. Start Preparing.**  
India-first AI Career Co-Pilot & Live Opportunity Radar for engineering students and freshers — unifying verified ATS jobs, early-stage startups (3–50 employees), off/on-campus drives, and tech-only walk-in drives in one place.

![CI](https://github.com/vinay7376/driveradar/actions/workflows/ci.yml/badge.svg)

---

## Core Features

- **Live Opportunity Radar (`src/components/RadarView.tsx`)**
  - Pulls fresher-friendly roles from **18 verified public ATS boards** across **Greenhouse, Lever & Ashby** (`GET /api/ats-sync` with 10-min cache, senior-role exclusion & cross-source deduplication).
  - Separates early-stage startups, walk-in drives (venue, schedule, docs checklist), off/on-campus drives, and community-flagged BPO/non-tech traps.
  - Built-in **Eligibility Engine** (`src/lib/eligibility.ts`) checking CGPA, batch, branch & location, plus **SSRF-safe Dead-Link Checker** (`POST /api/check-link`).
- **Truthful Resume Tailor & Real PDF Export**
  - Upload **`.pdf`, `.docx`, `.txt`, or `.md`** resumes (5 MB cap + magic-byte validation in `src/lib/resume-extract.ts`).
  - Zero-hallucination JD tailoring (`src/lib/ai-provider.ts` + `sanitizeUnverifiedClaims`) — supports optional `GEMINI_API_KEY` with deterministic fallback.
  - Exports real single-column ATS-friendly **PDF** via `@react-pdf/renderer` (`POST /api/resume-pdf`).
- **6-Stage Application Tracker & Immutable Snapshots**
  - `Saved → Applied → OA / Test → Interview → Offer → Rejected / Ghosted` with callback rate, application timeline, editable notes, and DPDP JSON export/delete.
- **Public SEO & City Hiring Heatmap**
  - Interactive India SVG city hiring heatmap + static pre-rendered [`/walk-ins`](/walk-ins), 8 `/city/[slug]` hubs, `/sitemap.xml`, `/robots.txt`, and OpenGraph metadata.
- **Chrome Extension MV3 Beta (`extension/`)**
  - Loadable unpacked MV3 extension with **1-click Master Profile JSON sync** and automated 1:1 rule parity tests against `src/lib/autofill-matcher.ts`.
- **PostgreSQL + Drizzle ORM Ready (`src/db/`)**
  - Normalized 9-table schema, lazy pooler-safe client (`prepare: false` for Supabase / Neon), SQL migration (`drizzle/0000_sparkling_shinobi_shaw.sql`), repository mappers, and idempotent seed script.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| Framework | Next.js 16 (App Router, Turbopack, `cacheComponents`), React 19, TypeScript (`strict`) |
| Styling | Tailwind CSS v4, `lucide-react` |
| Validation & AI | Zod v4, pluggable Gemini API (`GEMINI_API_KEY`) with deterministic guardrail |
| Documents | `@react-pdf/renderer` (export), `unpdf` + `mammoth` (PDF/DOCX import) |
| Database | PostgreSQL + Drizzle ORM (`postgres` driver, Supabase/Neon ready) |
| Testing & CI | Vitest (unit & parity tests), ESLint, GitHub Actions CI |
| Extension | Chrome Manifest V3 (`extension/`) |

---

## Local Quick Start (2 Minutes)

```bash
pnpm install
pnpm test:run      # Run all Vitest unit, security & parity tests
pnpm typecheck     # Strict TypeScript check
pnpm lint          # ESLint check
pnpm build         # Production Next.js build
pnpm dev           # Start at http://localhost:3000
```

## Production Deploy Stack: **Vercel (`bom1` Mumbai) + Supabase (`ap-south-1` Mumbai)**

1. **Supabase:** Create a project in **Mumbai (`ap-south-1`)**, copy the **Transaction Pooler (port `6543`)** URI as `DATABASE_URL`, and create a private Storage bucket named `resumes`.
2. **Vercel:** Import `vinay7376/driveradar` (already configured via `vercel.json` for Mumbai `bom1` + daily ATS cron at 08:30 AM IST) and set:
   - `DATABASE_URL` (Supabase Transaction Pooler URI, port `6543`)
   - `AUTH_SECRET` (random string, **>= 32 chars** — signs HMAC-SHA256 `HttpOnly` session cookies; fails closed when unset)
   - `SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` *(for private `resumes` bucket PDF/DOCX storage)*
   - `NEXT_PUBLIC_SITE_URL` *(your live Vercel URL)*
   - `GEMINI_API_KEY` *(optional — enables live AI phrasing in `/api/tailor`)*
3. Push schema and seed sample opportunities idempotently:
   ```bash
   pnpm db:push
   pnpm db:seed
   ```
See [`src/db/README.md`](src/db/README.md) for schema details.

## API Endpoints

| Method | Route | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service status & boolean DB/AI readiness flags (no secrets) |
| `GET` | `/api/v1/opportunities` | Paginated, filterable opportunities (`postgres` when configured, `snapshot-fallback` otherwise) |
| `GET`, `POST` | `/api/v1/applications` | Auth-gated (`401`), ownership-scoped tracker CRUD (`503` until `DATABASE_URL` is set) |
| `PATCH`, `DELETE` | `/api/v1/applications/[id]` | Auth-gated (`401`), UUID-validated, ownership-scoped status/timeline/notes updates |
| `GET`, `PUT` | `/api/v1/profile` | Auth-gated (`401`), ownership-scoped Master Profile sync (`503` until `DATABASE_URL` is set) |
| `POST` | `/api/v1/votes` | Auth-gated (`401`) community trust voting with unique-vote `409` guard |
| `GET` | `/api/v1/auth/session` | Safe session status inspection (never returns raw tokens/secrets) |
| `POST` | `/api/v1/auth/logout` | Clears `HttpOnly` session cookie (`Max-Age=0`) |
| `GET` | `/api/ats-sync` | Live sync across 18 Greenhouse/Lever/Ashby boards (cached, rate-limited) |
| `POST` | `/api/parse` | Parse raw WhatsApp/Telegram/JD text into structured opportunity |
| `POST` | `/api/founder-post` | Validate & publish startup/walk-in quick-post with trap detection |
| `POST` | `/api/parse-resume` | Extract structured profile from `.pdf`, `.docx`, `.txt`, `.md`, or raw text |
| `POST` | `/api/tailor` | Truthful JD-aligned resume summary & cold email draft |
| `POST` | `/api/resume-pdf` | Generate selectable-text A4 ATS resume PDF |
| `POST` | `/api/check-link` | SSRF-safe HTTP status probe for official job portal URLs |

## Current Status & Honest Roadmap

- **Current persistence:** Local browser `localStorage` by default; PostgreSQL + Drizzle schema, migration & repository layer are ready to switch on once `DATABASE_URL` is configured.
- **Next milestones:** Wire user Auth (RBAC: student / founder / TPO / admin) + DB-backed API routes, object storage for uploaded PDFs, scheduled dead-link cron worker, real Chrome E2E autofill testing, Gmail read-only OA/rejection sync, and public beta launch.

## License

MIT / Private evaluation note — check repository permissions before commercial redistribution.
