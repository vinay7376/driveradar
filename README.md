# DriveRadar

India-First Career Co-Pilot & Live Opportunity Radar for engineering students and freshers.

## What's Inside (Sprint 1 Foundation)
- **Next.js App Router + TypeScript (strict) + Tailwind CSS v4**
- **Tested Core Domain Engines (`src/lib/`)**
  - `types.ts` — Zod-validated schemas (`MasterProfile`, `JobOpportunity`, `TrackerEntry`)
  - `parser.ts` — Smart Paste parser for WhatsApp/Telegram walk-ins, startup posts, JDs & BPO trap detection
  - `matcher.ts` — Truthful JD-to-profile matcher, project ranker, cold email & Q&A builder (zero skill hallucination)
  - `ats-fetchers.ts` — Public Greenhouse & Lever job-board normalizers + community-trust deduplication
  - `storage.ts` — Clean repository abstraction (localStorage driver today, swappable with PostgreSQL/Drizzle or Firestore)
- **Backend API Routes**
  - `POST /api/parse` — Zod-validated raw job/drive post parser
  - `GET /api/ats-preview` — Demonstrates live Greenhouse/Lever normalization & deduplication
- **Automated Unit Tests (`tests/core.test.ts`)** — Vitest suite verifying parser, truthfulness guardrail, skill gaps, ATS normalization & deduplication

## Quick Start (2 Minutes)
```bash
pnpm install
pnpm test:run      # Run unit tests
pnpm typecheck     # Strict TypeScript check
pnpm lint          # ESLint check
pnpm build         # Production build
pnpm dev           # Run locally at http://localhost:3000
```

## Roadmap
See the master startup blueprint for Phases 0–5 (Chrome Extension MV3 autofill, live ATS workers, PostgreSQL/pgvector, founder quick-post portal, and FOUNDER.org Fellowship 2027 readiness).
