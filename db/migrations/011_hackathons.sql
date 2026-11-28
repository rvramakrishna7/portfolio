-- Migration 011_hackathons.sql
-- Table for curated hackathons

CREATE TABLE IF NOT EXISTS hackathons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source TEXT NOT NULL,
  external_id TEXT NOT NULL,
  title TEXT NOT NULL,
  organizer TEXT,
  url TEXT NOT NULL,
  mode TEXT CHECK (mode IN ('online', 'in_person', 'hybrid', 'unknown')),
  location TEXT,
  fee_inr INT,
  fee_known BOOLEAN NOT NULL DEFAULT false,
  prize_text TEXT,
  prize_cash_inr INT,
  has_cash BOOLEAN NOT NULL DEFAULT false,
  has_gadget BOOLEAN NOT NULL DEFAULT false,
  has_job BOOLEAN NOT NULL DEFAULT false,
  certificate_only BOOLEAN NOT NULL DEFAULT false,
  deadline TIMESTAMPTZ,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  india_ok BOOLEAN NOT NULL DEFAULT false,
  qualifies BOOLEAN NOT NULL DEFAULT false,
  reject_reason TEXT,
  why JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'interested', 'registered', 'skipped', 'done')),
  raw JSONB,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (source, external_id)
);

CREATE INDEX IF NOT EXISTS idx_hackathons_qualifies ON hackathons (qualifies, deadline);
CREATE INDEX IF NOT EXISTS idx_hackathons_status ON hackathons (status);
