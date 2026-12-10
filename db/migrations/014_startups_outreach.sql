-- Migration 014_startups_outreach.sql
-- Plain SQL, IF NOT EXISTS everywhere, zero dollar-quote tokens

CREATE TABLE IF NOT EXISTS startups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  industry TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  team_size TEXT NOT NULL DEFAULT '',
  stage TEXT NOT NULL DEFAULT '',
  raised TEXT NOT NULL DEFAULT '',
  last_funded TEXT NOT NULL DEFAULT '',
  yc_batch TEXT NOT NULL DEFAULT '',
  hiring BOOLEAN NOT NULL DEFAULT false,
  verified BOOLEAN NOT NULL DEFAULT false,
  website TEXT,
  linkedin_url TEXT,
  x_url TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  collections TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS startup_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  startup_id UUID NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT '',
  email TEXT,
  linkedin_url TEXT,
  x_url TEXT,
  verified BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS startup_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  startup_id UUID NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES startup_contacts(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'email',
  template_key TEXT NOT NULL DEFAULT 'three_highlights',
  role_target TEXT NOT NULL DEFAULT '',
  subject TEXT,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  thread_step INT NOT NULL DEFAULT 0,
  followup_due_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  replied_at TIMESTAMPTZ,
  recipient TEXT,
  sources_used TEXT[] NOT NULL DEFAULT '{}',
  track_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT startup_drafts_kind_check CHECK (kind IN ('email', 'dm')),
  CONSTRAINT startup_drafts_status_check CHECK (status IN ('draft', 'approved', 'sent', 'replied', 'closed', 'discarded'))
);

CREATE TABLE IF NOT EXISTS startup_prefs (
  id TEXT PRIMARY KEY DEFAULT 'owner',
  looking_for TEXT[] NOT NULL DEFAULT ARRAY['Engineering', 'Data & AI'],
  x_handle TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_startups_created_at ON startups (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_startup_contacts_startup_id ON startup_contacts (startup_id);
CREATE INDEX IF NOT EXISTS idx_startup_drafts_startup_id ON startup_drafts (startup_id);
CREATE INDEX IF NOT EXISTS idx_startup_drafts_status ON startup_drafts (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_startup_drafts_sent_at ON startup_drafts (sent_at DESC);
