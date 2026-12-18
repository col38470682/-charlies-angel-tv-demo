-- Additive, only ranking-related indexes. Keep primary keys and all other tables untouched.
CREATE INDEX IF NOT EXISTS angel_feed_v14_publication_chronology ON publications(created_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS angel_feed_v14_repost_by_post ON publication_reposts(post_id,created_at,account_id);
-- Existing account_follows_incoming(followed_id,follower_id) already covers this lookup.
