CREATE TYPE "public"."employment_type" AS ENUM('internship', 'fulltime');--> statement-breakpoint
CREATE TYPE "public"."job_category" AS ENUM('startup', 'walkin', 'campus', 'mnc');--> statement-breakpoint
CREATE TYPE "public"."tracker_status" AS ENUM('saved', 'applied', 'oa', 'interview', 'offer', 'rejected', 'ghosted');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('student', 'founder', 'tpo', 'admin');--> statement-breakpoint
CREATE TYPE "public"."vote_kind" AS ENUM('active', 'oa', 'bpo', 'closed');--> statement-breakpoint
CREATE TYPE "public"."work_mode" AS ENUM('Remote', 'Hybrid', 'On-Site');--> statement-breakpoint
CREATE TABLE "applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"opportunity_id" uuid,
	"company" text NOT NULL,
	"role" text NOT NULL,
	"status" "tracker_status" DEFAULT 'saved' NOT NULL,
	"applied_date" text NOT NULL,
	"match_score" integer DEFAULT 0 NOT NULL,
	"selected_project_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"channel" text NOT NULL,
	"jd_snapshot" text NOT NULL,
	"email_snapshot" text DEFAULT '' NOT NULL,
	"resume_summary_snapshot" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"timeline" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_user_id" uuid,
	"action" text NOT NULL,
	"resource_type" text NOT NULL,
	"resource_id" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "candidate_profiles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"city" text DEFAULT '' NOT NULL,
	"college" text DEFAULT '' NOT NULL,
	"branch" text DEFAULT 'CSE' NOT NULL,
	"batch" text DEFAULT '2026' NOT NULL,
	"cgpa_display" text DEFAULT '' NOT NULL,
	"cgpa_numeric" real,
	"github" text DEFAULT '' NOT NULL,
	"linkedin" text DEFAULT '' NOT NULL,
	"portfolio" text DEFAULT '' NOT NULL,
	"expected_ctc" text DEFAULT '' NOT NULL,
	"notice" text DEFAULT '' NOT NULL,
	"skills" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "candidate_projects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"stack" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"bullets" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"repo_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "opportunities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"external_key" text,
	"submitted_by_user_id" uuid,
	"company" text NOT NULL,
	"role" text NOT NULL,
	"category" "job_category" NOT NULL,
	"source" text NOT NULL,
	"apply_url" text,
	"batch" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"min_cgpa" real,
	"eligible_branches" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"employment_type" "employment_type",
	"city" text NOT NULL,
	"work_mode" "work_mode" DEFAULT 'On-Site' NOT NULL,
	"ctc" text DEFAULT '' NOT NULL,
	"team_size" text,
	"stage" text,
	"venue" text,
	"drive_date" text,
	"docs" text,
	"founder_email" text,
	"is_tech" boolean DEFAULT true NOT NULL,
	"skills" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"description" text NOT NULL,
	"is_expired" boolean DEFAULT false NOT NULL,
	"last_checked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "opportunities_external_key_unique" UNIQUE("external_key")
);
--> statement-breakpoint
CREATE TABLE "opportunity_votes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"opportunity_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" "vote_kind" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "prep_checklist_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"text" text NOT NULL,
	"done" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "resume_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"file_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"storage_key" text NOT NULL,
	"sha256" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"display_name" text NOT NULL,
	"role" "user_role" DEFAULT 'student' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_opportunity_id_opportunities_id_fk" FOREIGN KEY ("opportunity_id") REFERENCES "public"."opportunities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "candidate_profiles" ADD CONSTRAINT "candidate_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "candidate_projects" ADD CONSTRAINT "candidate_projects_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opportunities" ADD CONSTRAINT "opportunities_submitted_by_user_id_users_id_fk" FOREIGN KEY ("submitted_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opportunity_votes" ADD CONSTRAINT "opportunity_votes_opportunity_id_opportunities_id_fk" FOREIGN KEY ("opportunity_id") REFERENCES "public"."opportunities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opportunity_votes" ADD CONSTRAINT "opportunity_votes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prep_checklist_items" ADD CONSTRAINT "prep_checklist_items_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_documents" ADD CONSTRAINT "resume_documents_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "applications_user_opp_idx" ON "applications" USING btree ("user_id","opportunity_id");--> statement-breakpoint
CREATE INDEX "applications_user_status_idx" ON "applications" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "audit_logs_actor_idx" ON "audit_logs" USING btree ("actor_user_id","created_at");--> statement-breakpoint
CREATE INDEX "candidate_projects_user_idx" ON "candidate_projects" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "opportunities_cat_city_idx" ON "opportunities" USING btree ("category","city");--> statement-breakpoint
CREATE INDEX "opportunities_active_idx" ON "opportunities" USING btree ("is_expired","is_tech");--> statement-breakpoint
CREATE UNIQUE INDEX "opportunity_votes_unique_idx" ON "opportunity_votes" USING btree ("opportunity_id","user_id","kind");--> statement-breakpoint
CREATE INDEX "opportunity_votes_opp_idx" ON "opportunity_votes" USING btree ("opportunity_id");--> statement-breakpoint
CREATE INDEX "prep_checklist_user_idx" ON "prep_checklist_items" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "resume_documents_user_idx" ON "resume_documents" USING btree ("user_id");