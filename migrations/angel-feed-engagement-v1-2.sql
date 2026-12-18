-- Angel Feed Engine 1.2, isolated additive D1 test migration.
-- No existing tables or Angel Shield configuration are modified.
CREATE TABLE IF NOT EXISTS angel_feed_watch_consent (
  viewer_id TEXT PRIMARY KEY NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS angel_feed_watch_signals (
  viewer_id TEXT NOT NULL,
  post_id TEXT NOT NULL,
  watch_ms INTEGER NOT NULL CHECK(watch_ms BETWEEN 0 AND 600000),
  completed INTEGER NOT NULL DEFAULT 0 CHECK(completed IN (0,1)),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY(viewer_id,post_id)
);
CREATE INDEX IF NOT EXISTS angel_feed_watch_post_recent ON angel_feed_watch_signals(post_id,updated_at);
CREATE INDEX IF NOT EXISTS angel_feed_watch_expiry ON angel_feed_watch_signals(updated_at);
