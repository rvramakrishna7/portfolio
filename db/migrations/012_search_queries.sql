-- Migration 012: Search query usage tracking (daily, monthly, lifetime)
-- Tracks external search provider calls (Serper, Tavily, Google)

CREATE TABLE IF NOT EXISTS search_query_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL,
  count INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_search_query_events_created_at ON search_query_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_search_query_events_provider ON search_query_events(provider);
