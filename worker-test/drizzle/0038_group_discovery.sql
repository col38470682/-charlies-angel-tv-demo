-- Existing groups were already listed in discovery.
ALTER TABLE chat_groups ADD COLUMN discoverable INTEGER NOT NULL DEFAULT 1 CHECK(discoverable IN (0,1));
--> statement-breakpoint
CREATE INDEX chat_groups_discovery ON chat_groups(discoverable, created_at DESC, id DESC);
