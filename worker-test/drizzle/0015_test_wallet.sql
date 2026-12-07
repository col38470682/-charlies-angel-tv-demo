CREATE TABLE test_wallet_entries (
  id TEXT PRIMARY KEY NOT NULL,
  account_id TEXT NOT NULL,
  delta INTEGER NOT NULL,
  context TEXT NOT NULL CHECK (context IN ('recharge', 'live', 'publication')),
  target TEXT,
  recipient_id TEXT,
  gift TEXT,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX test_wallet_account ON test_wallet_entries(account_id, created_at DESC);
--> statement-breakpoint
CREATE INDEX test_wallet_recipient ON test_wallet_entries(recipient_id, created_at DESC);
--> statement-breakpoint
ALTER TABLE publication_gifts ADD COLUMN test_cost INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE live_interactions ADD COLUMN test_cost INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TRIGGER publication_test_gift AFTER INSERT ON publication_gifts WHEN NEW.test_cost > 0
BEGIN
  INSERT INTO test_wallet_entries VALUES (NEW.id, NEW.sender_id, -NEW.test_cost, 'publication', NEW.post_id,
    (SELECT account_id FROM publications WHERE id = NEW.post_id), NEW.gift, NEW.created_at);
END;
--> statement-breakpoint
CREATE TRIGGER live_test_gift AFTER INSERT ON live_interactions WHEN NEW.test_cost > 0
BEGIN
  INSERT INTO test_wallet_entries VALUES (NEW.id, NEW.account_id, -NEW.test_cost, 'live', NEW.room,
    (SELECT host_id FROM private_lives WHERE room = NEW.room), NEW.body, NEW.created_at);
END;
