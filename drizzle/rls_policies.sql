-- DriveRadar — Supabase PostgreSQL Row Level Security (RLS) Policy Blueprint
-- Review carefully and run manually in Supabase SQL Editor ONLY AFTER `pnpm db:push`.
-- Never auto-applied by DriveRadar. Designed for strict tenant isolation (zero IDOR).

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
-- These policies protect any direct PostgREST / anon / authenticated client queries.

-- 2. users: users can read/update only their own row
CREATE POLICY "users_select_own" ON public.users
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY "users_update_own" ON public.users
  FOR UPDATE USING (auth.uid() = id);

-- 3. candidate_profiles / projects / resumes / applications / checklist: strict owner-only
CREATE POLICY "profiles_owner_all" ON public.candidate_profiles
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "projects_owner_all" ON public.candidate_projects
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "resumes_owner_all" ON public.resume_documents
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "applications_owner_all" ON public.applications
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "checklist_owner_all" ON public.prep_checklist_items
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 4. opportunities: public read of active (non-expired) listings; owner can edit their submission
CREATE POLICY "opportunities_public_read_active" ON public.opportunities
  FOR SELECT USING (is_expired = false);

CREATE POLICY "opportunities_insert_authenticated" ON public.opportunities
  FOR INSERT WITH CHECK (auth.uid() = submitted_by_user_id);

CREATE POLICY "opportunities_update_submitter" ON public.opportunities
  FOR UPDATE USING (auth.uid() = submitted_by_user_id);

-- 5. opportunity_votes: users can read counts via server/view and only manage their own votes
CREATE POLICY "votes_owner_insert" ON public.opportunity_votes
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "votes_owner_select" ON public.opportunity_votes
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "votes_owner_delete" ON public.opportunity_votes
  FOR DELETE USING (auth.uid() = user_id);

-- 6. audit_logs: locked down (server/service-role only; no client read/write)
-- Intentionally no permissive policies for anon/authenticated roles.

-- 7. Private Supabase Storage bucket `resumes` policy template
-- Create bucket `resumes` with Public = FALSE in Supabase Dashboard, then optionally apply:
-- CREATE POLICY "resumes_bucket_owner_read" ON storage.objects
--   FOR SELECT USING (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text);
-- CREATE POLICY "resumes_bucket_owner_insert" ON storage.objects
--   FOR INSERT WITH CHECK (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text);
-- CREATE POLICY "resumes_bucket_owner_delete" ON storage.objects
--   FOR DELETE USING (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text);
