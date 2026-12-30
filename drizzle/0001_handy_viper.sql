DROP INDEX "opportunities_active_idx";--> statement-breakpoint
DROP INDEX "opportunity_votes_opp_idx";--> statement-breakpoint
DROP INDEX "resume_documents_user_idx";--> statement-breakpoint
CREATE INDEX "applications_user_updated_idx" ON "applications" USING btree ("user_id","updated_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "applications_opp_id_idx" ON "applications" USING btree ("opportunity_id") WHERE "applications"."opportunity_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "opportunities_active_created_idx" ON "opportunities" USING btree ("created_at" DESC NULLS LAST) WHERE "opportunities"."is_expired" = false;--> statement-breakpoint
CREATE INDEX "opportunities_active_tech_cat_city_idx" ON "opportunities" USING btree ("category","city","created_at" DESC NULLS LAST) WHERE "opportunities"."is_expired" = false AND "opportunities"."is_tech" = true;--> statement-breakpoint
CREATE INDEX "opportunities_submitted_by_idx" ON "opportunities" USING btree ("submitted_by_user_id") WHERE "opportunities"."submitted_by_user_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "resume_documents_user_created_idx" ON "resume_documents" USING btree ("user_id","created_at" DESC NULLS LAST);