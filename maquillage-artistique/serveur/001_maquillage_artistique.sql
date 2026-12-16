-- Migration additive; apply only to a confirmed test database first.
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS ca_art_looks (
  id TEXT PRIMARY KEY,
  author_id TEXT NOT NULL,
  author_label TEXT NOT NULL,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL,
  model TEXT NOT NULL,
  colors_json TEXT NOT NULL CHECK(json_valid(colors_json)),
  intensity INTEGER NOT NULL CHECK(intensity BETWEEN 1 AND 100),
  status TEXT NOT NULL CHECK(status IN ('pending','approved','rejected','withdrawn')),
  review_reason TEXT,
  reviewed_by TEXT,
  created_at INTEGER NOT NULL,
  reviewed_at INTEGER
);
CREATE INDEX IF NOT EXISTS ca_art_looks_catalog ON ca_art_looks(status, created_at DESC);
CREATE INDEX IF NOT EXISTS ca_art_looks_author ON ca_art_looks(author_id, created_at DESC);
CREATE INDEX IF NOT EXISTS ca_art_looks_name ON ca_art_looks(author_id, name_key);
CREATE TABLE IF NOT EXISTS ca_art_usage (
  id TEXT PRIMARY KEY,
  content_id TEXT NOT NULL,
  content_type TEXT NOT NULL CHECK(content_type IN ('photo','video','live')),
  publisher_id TEXT NOT NULL,
  look_id TEXT NOT NULL REFERENCES ca_art_looks(id),
  author_id TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  ended_at INTEGER,
  CHECK(ended_at IS NULL OR ended_at >= started_at)
);
CREATE UNIQUE INDEX IF NOT EXISTS ca_art_single_active_usage ON ca_art_usage(content_type,content_id) WHERE ended_at IS NULL;
CREATE TABLE IF NOT EXISTS ca_art_rate_policy (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK(type IN ('photo','video','live')),
  basis TEXT NOT NULL CHECK(length(trim(basis)) > 0),
  rate_bps INTEGER NOT NULL CHECK(rate_bps BETWEEN 0 AND 10000),
  effective_at INTEGER NOT NULL,
  approved_by TEXT NOT NULL,
  UNIQUE(type,effective_at)
);
-- No rows are seeded: no approved policy means no entitlement is payable.
-- The source revenue event is globally unique and is not supplied by the web client.
CREATE TABLE IF NOT EXISTS ca_art_entitlement (
  revenue_event_id TEXT PRIMARY KEY,
  usage_id TEXT NOT NULL REFERENCES ca_art_usage(id),
  author_id TEXT NOT NULL,
  policy_id TEXT REFERENCES ca_art_rate_policy(id),
  currency TEXT NOT NULL CHECK(length(currency)=3),
  eligible_cents INTEGER NOT NULL CHECK(eligible_cents>=0),
  rate_bps INTEGER CHECK(rate_bps BETWEEN 0 AND 10000),
  share_cents INTEGER CHECK(share_cents>=0),
  status TEXT NOT NULL CHECK(status IN ('awaiting_policy','accrued','void')),
  event_at INTEGER NOT NULL,
  recorded_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ca_art_entitlement_author ON ca_art_entitlement(author_id, recorded_at DESC);
-- One confirmed reversal per source reversal event; adjustments are separate accounting rows.
CREATE TABLE IF NOT EXISTS ca_art_reversal(
  reversal_event_id TEXT PRIMARY KEY,
  revenue_event_id TEXT NOT NULL REFERENCES ca_art_entitlement(revenue_event_id),
  eligible_cents INTEGER NOT NULL CHECK(eligible_cents>0),
  share_cents INTEGER NOT NULL CHECK(share_cents>=0),
  recorded_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ca_art_reversal_event ON ca_art_reversal(revenue_event_id);
