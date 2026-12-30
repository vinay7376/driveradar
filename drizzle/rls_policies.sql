-- DriveRadar — Hardened Supabase PostgreSQL Row Level Security (RLS) Policy Blueprint
-- Review carefully and run manually in Supabase SQL Editor ONLY AFTER `pnpm db:push` (or Drizzle migrations).
-- Never auto-applied by DriveRadar. Designed for strict tenant isolation (zero IDOR) and InitPlan caching.

-- 1. Enable RLS on all 9 application tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidate_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidate_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resume_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opportunity_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prep_checklist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Note: DriveRadar server-side Drizzle routes connect via service role / DB owner.
-- These policies protect direct PostgREST / anon / authenticated client queries.
-- Wrapping auth.uid() in (SELECT auth.uid()) enables Postgres InitPlan caching (evaluated once per query).

-- 2. users: users can read/update only their own row and CANNOT self-escalate `role`
CREATE POLICY "users_select_own" ON public.users
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = id);

CREATE POLICY "users_update_own" ON public.users
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK (
    (SELECT auth.uid()) = id
    AND role = (SELECT u.role FROM public.users u WHERE u.id = (SELECT auth.uid()))
  );

-- Defense-in-depth: block direct client updates to role/id/created_at columns
REVOKE UPDATE (role, id, created_at) ON public.users FROM anon, authenticated;

-- 3. candidate_profiles / projects / resumes / applications / checklist: strict owner-only
CREATE POLICY "profiles_owner_all" ON public.candidate_profiles
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "projects_owner_all" ON public.candidate_projects
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "resumes_owner_all" ON public.resume_documents
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "applications_owner_all" ON public.applications
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "checklist_owner_all" ON public.prep_checklist_items
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- 4. opportunities: public read of active (non-expired) listings; hide founder_email from direct anon/auth reads
CREATE POLICY "opportunities_public_read_active" ON public.opportunities
  FOR SELECT TO anon, authenticated
  USING (is_expired = false);

REVOKE SELECT (founder_email) ON public.opportunities FROM anon, authenticated;

CREATE POLICY "opportunities_insert_authenticated" ON public.opportunities
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = submitted_by_user_id);

CREATE POLICY "opportunities_update_submitter" ON public.opportunities
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = submitted_by_user_id)
  WITH CHECK ((SELECT auth.uid()) = submitted_by_user_id);

-- 5. opportunity_votes: users can manage only their own votes
CREATE POLICY "votes_owner_insert" ON public.opportunity_votes
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "votes_owner_select" ON public.opportunity_votes
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "votes_owner_delete" ON public.opportunity_votes
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- 6. audit_logs: locked down (server/service-role only; no client read/write)
REVOKE ALL ON public.audit_logs FROM anon, authenticated;

-- 7. Private Supabase Storage bucket `resumes` policy template
-- Create bucket `resumes` with Public = FALSE in Supabase Dashboard, then apply:
-- CREATE POLICY "resumes_bucket_owner_read" ON storage.objects
--   FOR SELECT TO authenticated
--   USING (bucket_id = 'resumes' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
-- CREATE POLICY "resumes_bucket_owner_insert" ON storage.objects
--   FOR INSERT TO authenticated
--   WITH CHECK (bucket_id = 'resumes' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
-- CREATE POLICY "resumes_bucket_owner_delete" ON storage.objects
--   FOR DELETE TO authenticated
--   USING (bucket_id = 'resumes' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
