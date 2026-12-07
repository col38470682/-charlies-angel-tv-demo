CREATE INDEX account_follows_incoming ON account_follows(followed_id, follower_id);
--> statement-breakpoint
CREATE TABLE account_follow_requests (
  follower_id TEXT NOT NULL,
  followed_id TEXT NOT NULL,
  PRIMARY KEY(follower_id, followed_id),
  CHECK(follower_id <> followed_id)
);
--> statement-breakpoint
CREATE INDEX account_follow_requests_incoming ON account_follow_requests(followed_id, follower_id);
--> statement-breakpoint
CREATE TABLE account_friendships (
  sender_id TEXT NOT NULL,
  recipient_id TEXT NOT NULL,
  accepted INTEGER NOT NULL DEFAULT 0 CHECK(accepted IN (0,1)),
  PRIMARY KEY(sender_id, recipient_id),
  CHECK(sender_id <> recipient_id)
);
--> statement-breakpoint
CREATE UNIQUE INDEX account_friendships_pair ON account_friendships(min(sender_id,recipient_id), max(sender_id,recipient_id));
--> statement-breakpoint
CREATE INDEX account_friendships_incoming ON account_friendships(recipient_id, sender_id);
--> statement-breakpoint
CREATE TABLE account_contact_circles (
  owner_id TEXT NOT NULL,
  peer_id TEXT NOT NULL,
  circle TEXT NOT NULL CHECK(circle IN ('close-family','family','close-friend')),
  PRIMARY KEY(owner_id, peer_id),
  CHECK(owner_id <> peer_id)
);
--> statement-breakpoint
CREATE VIEW blocked_contact_pairs AS
  SELECT account_id AS viewer_id, peer_id AS peer_id FROM direct_message_options WHERE blocked=1
  UNION ALL
  SELECT peer_id, account_id FROM direct_message_options WHERE blocked=1;
--> statement-breakpoint
CREATE VIEW verified_contact_pairs AS
  SELECT c.owner_id AS viewer_id, c.peer_id
  FROM temporary_call_contact_confirmations c
  JOIN temporary_call_contact_confirmations peer ON peer.owner_id=c.peer_id AND peer.peer_id=c.owner_id
  WHERE NOT EXISTS(SELECT 1 FROM blocked_contact_pairs b WHERE b.viewer_id=c.owner_id AND b.peer_id=c.peer_id);
--> statement-breakpoint
CREATE TABLE account_contact_photos (
  account_id TEXT PRIMARY KEY NOT NULL,
  media_type TEXT NOT NULL CHECK(media_type IN ('image/jpeg','image/png','image/webp')),
  photo BLOB NOT NULL CHECK(length(photo) BETWEEN 1 AND 262144)
);
--> statement-breakpoint
DELETE FROM temporary_call_contact_confirmations
WHERE EXISTS(SELECT 1 FROM blocked_contact_pairs b WHERE b.viewer_id=owner_id AND b.peer_id=temporary_call_contact_confirmations.peer_id);
--> statement-breakpoint
-- Both entry points for blocking write the existing options table.
CREATE TRIGGER contact_block_created AFTER INSERT ON direct_message_options WHEN NEW.blocked=1
BEGIN
  DELETE FROM temporary_call_contact_confirmations
    WHERE (owner_id=NEW.account_id AND peer_id=NEW.peer_id) OR (owner_id=NEW.peer_id AND peer_id=NEW.account_id);
  DELETE FROM account_follow_requests
    WHERE (follower_id=NEW.account_id AND followed_id=NEW.peer_id) OR (follower_id=NEW.peer_id AND followed_id=NEW.account_id);
  DELETE FROM account_friendships WHERE accepted=0
    AND ((sender_id=NEW.account_id AND recipient_id=NEW.peer_id) OR (sender_id=NEW.peer_id AND recipient_id=NEW.account_id));
END;
--> statement-breakpoint
CREATE TRIGGER contact_block_updated AFTER UPDATE OF blocked ON direct_message_options WHEN OLD.blocked=0 AND NEW.blocked=1
BEGIN
  DELETE FROM temporary_call_contact_confirmations
    WHERE (owner_id=NEW.account_id AND peer_id=NEW.peer_id) OR (owner_id=NEW.peer_id AND peer_id=NEW.account_id);
  DELETE FROM account_follow_requests
    WHERE (follower_id=NEW.account_id AND followed_id=NEW.peer_id) OR (follower_id=NEW.peer_id AND followed_id=NEW.account_id);
  DELETE FROM account_friendships WHERE accepted=0
    AND ((sender_id=NEW.account_id AND recipient_id=NEW.peer_id) OR (sender_id=NEW.peer_id AND recipient_id=NEW.account_id));
END;
