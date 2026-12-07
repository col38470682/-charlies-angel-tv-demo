CREATE TABLE stripe_test_orders (
  id TEXT PRIMARY KEY NOT NULL,
  account_id TEXT NOT NULL,
  session_id TEXT UNIQUE,
  tokens INTEGER NOT NULL,
  cents INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX stripe_test_orders_account ON stripe_test_orders(account_id, created_at DESC);
