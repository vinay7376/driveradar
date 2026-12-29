# DriveRadar PostgreSQL + Drizzle Setup

The local MVP currently persists student state in browser `localStorage` (`src/lib/storage.ts`).
When ready to move to multi-user cloud persistence (Supabase or Neon Postgres):

1. Create a free PostgreSQL database on **Supabase** or **Neon**.
2. Copy the pooled connection string into `.env.local` (never commit secrets):
   ```bash
   DATABASE_URL="postgresql://user:pass@host/db?sslmode=require"
   ```
3. Push schema (or generate tracked migrations first):
   ```bash
   pnpm db:generate
   pnpm db:push
   ```
4. Tables created (`src/db/schema.ts`):
   - `users` — Role-based accounts (`student`, `founder`, `tpo`, `admin`)
   - `candidate_profiles`, `candidate_projects`, `resume_documents` (stores object-storage keys, never raw PDF blobs)
   - `opportunities` (unique `external_key` for cross-source deduplication) + `opportunity_votes` (1 vote/user/kind constraint)
   - `applications` (immutable JD/resume/email snapshots + timeline JSONB + unique `(user_id, opportunity_id)`)
   - `prep_checklist_items`, `audit_logs`
5. `src/db/index.ts` uses `prepare: false` so it works cleanly with PgBouncer / Supabase Transaction Pooler / Neon Serverless.
