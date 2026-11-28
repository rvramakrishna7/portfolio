-- Migration 010: Telegram and external inbound channels table and seeds
-- Plain SQL statements only, no dollar quotes.

CREATE TABLE IF NOT EXISTS inbound_channels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT UNIQUE NOT NULL,
  title TEXT,
  kind TEXT NOT NULL DEFAULT 'jobs' CHECK (kind IN ('jobs', 'hackathons')),
  enabled BOOLEAN NOT NULL DEFAULT true,
  last_message_id BIGINT NOT NULL DEFAULT 0,
  last_run_at TIMESTAMPTZ,
  last_error TEXT,
  seen_total INT NOT NULL DEFAULT 0,
  kept_total INT NOT NULL DEFAULT 0,
  flagged_total INT NOT NULL DEFAULT 0,
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS inbound_channels_kind_idx ON inbound_channels (kind);
CREATE INDEX IF NOT EXISTS inbound_channels_enabled_idx ON inbound_channels (enabled);

-- Seed initial channels (jobs)
INSERT INTO inbound_channels (username, kind, title) VALUES
  ('internfreak', 'jobs', 'Intern Freak'),
  ('jobsandinternshipsupdates', 'jobs', 'Jobs and Internships Updates'),
  ('offcampusjobsindia', 'jobs', 'Off Campus Jobs India'),
  ('fresherjobinfo', 'jobs', 'Fresher Job Info'),
  ('freshersdunia', 'jobs', 'Freshers Dunia'),
  ('FreshersHunt', 'jobs', 'Freshers Hunt'),
  ('codingmaster52', 'jobs', 'Coding Master'),
  ('jobs_internship', 'jobs', 'Jobs & Internship'),
  ('IndiaSoftwareTechnicalJobs', 'jobs', 'India Software Technical Jobs'),
  ('TechHub30', 'jobs', 'Tech Hub'),
  ('hireageek', 'jobs', 'Hire A Geek'),
  ('remoteeverafter', 'jobs', 'Remote Ever After')
ON CONFLICT (username) DO NOTHING;

-- Seed initial channels (hackathons - stored now, used by J-HACKATHONS)
INSERT INTO inbound_channels (username, kind, title) VALUES
  ('WeMakeDevs', 'hackathons', 'WeMakeDevs'),
  ('Hackathonlistworld', 'hackathons', 'Hackathon List World')
ON CONFLICT (username) DO NOTHING;
