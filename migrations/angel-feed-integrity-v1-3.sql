-- Angel Feed 1.3: additive test-only integrity counters, no existing tables altered.
CREATE TABLE IF NOT EXISTS angel_feed_integrity_budget (
  root_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK(action IN ('reaction','share','watch')),
  minute_bucket INTEGER NOT NULL,
  minute_count INTEGER NOT NULL,
  hour_bucket INTEGER NOT NULL,
  hour_count INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY(root_id,action)
);
CREATE INDEX IF NOT EXISTS angel_feed_integrity_expiry ON angel_feed_integrity_budget(updated_at);
CREATE TABLE IF NOT EXISTS angel_feed_attributed_shares (
  post_id TEXT NOT NULL,
  root_id TEXT NOT NULL,
  event_id TEXT NOT NULL UNIQUE,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY(post_id,root_id)
);
CREATE INDEX IF NOT EXISTS angel_feed_attributed_shares_expiry ON angel_feed_attributed_shares(updated_at);
