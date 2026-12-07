CREATE TABLE follower_notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  recipient_id TEXT NOT NULL,
  follower_id TEXT NOT NULL,
  read_at INTEGER,
  UNIQUE(recipient_id, follower_id)
);
--> statement-breakpoint
CREATE INDEX follower_notifications_unread
ON follower_notifications(recipient_id, id DESC) WHERE read_at IS NULL;
--> statement-breakpoint
INSERT INTO follower_notifications (recipient_id, follower_id)
SELECT followed_id, follower_id FROM account_follows;
--> statement-breakpoint
CREATE TRIGGER follower_notification_created
AFTER INSERT ON account_follows
BEGIN
  INSERT INTO follower_notifications (recipient_id, follower_id)
  VALUES (NEW.followed_id, NEW.follower_id) ON CONFLICT DO NOTHING;
END;
--> statement-breakpoint
CREATE TRIGGER follower_notification_removed
AFTER DELETE ON account_follows
BEGIN
  DELETE FROM follower_notifications WHERE recipient_id=OLD.followed_id AND follower_id=OLD.follower_id;
END;
