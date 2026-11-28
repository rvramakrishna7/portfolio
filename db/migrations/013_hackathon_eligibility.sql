-- Migration 013_hackathon_eligibility.sql
-- Plain SQL, IF NOT EXISTS / safe alterations, no dollar-quote tokens

ALTER TABLE hackathons ADD COLUMN IF NOT EXISTS solo_allowed TEXT;
ALTER TABLE hackathons ADD COLUMN IF NOT EXISTS team_max INT;
ALTER TABLE hackathons ADD COLUMN IF NOT EXISTS min_age INT;
ALTER TABLE hackathons ADD COLUMN IF NOT EXISTS max_age INT;
ALTER TABLE hackathons ADD COLUMN IF NOT EXISTS students_only TEXT;
ALTER TABLE hackathons ADD COLUMN IF NOT EXISTS eligibility_verdict TEXT;
ALTER TABLE hackathons ADD COLUMN IF NOT EXISTS eligibility_reason TEXT;
ALTER TABLE hackathons ADD COLUMN IF NOT EXISTS rules_url TEXT;
ALTER TABLE hackathons ADD COLUMN IF NOT EXISTS rules_hash TEXT;
ALTER TABLE hackathons ADD COLUMN IF NOT EXISTS rules_checked_at TIMESTAMPTZ;
ALTER TABLE hackathons ADD COLUMN IF NOT EXISTS closing_soon BOOLEAN DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_hackathons_verdict ON hackathons (eligibility_verdict, deadline);
