CREATE TABLE publication_gifts_catalog (
  id TEXT PRIMARY KEY NOT NULL,
  post_id TEXT NOT NULL REFERENCES publications(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL,
  gift TEXT NOT NULL CHECK (gift IN ('🌹', '⭐', '👏', '🏆', '👑', '🎆', 'heart-red', 'heart-ribbon', 'heart-spark', 'heart-pulse', 'heart-bloom', 'heart-red-beat', 'heart-spark-beat', 'heart-burst', 'heart-star-rain', 'heart-ribbon-spin', 'heart-ribbon-grand', 'heart-kiss-stars', 'heart-kiss-flower')),
  created_at INTEGER NOT NULL,
  test_cost INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
INSERT INTO publication_gifts_catalog SELECT id, post_id, sender_id, gift, created_at, test_cost FROM publication_gifts;
--> statement-breakpoint
DROP TABLE publication_gifts;
--> statement-breakpoint
ALTER TABLE publication_gifts_catalog RENAME TO publication_gifts;
--> statement-breakpoint
CREATE INDEX publication_gifts_history ON publication_gifts(post_id, created_at DESC, id DESC);
--> statement-breakpoint
CREATE TRIGGER publication_test_gift AFTER INSERT ON publication_gifts WHEN NEW.test_cost > 0
BEGIN
  INSERT INTO test_wallet_entries VALUES (NEW.id, NEW.sender_id, -NEW.test_cost, 'publication', NEW.post_id,
    (SELECT account_id FROM publications WHERE id = NEW.post_id), NEW.gift, NEW.created_at);
END;
