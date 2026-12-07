CREATE TABLE tranzak_test_orders (
  id TEXT PRIMARY KEY NOT NULL,
  account_id TEXT NOT NULL,
  network TEXT NOT NULL,
  tokens INTEGER NOT NULL,
  amount INTEGER NOT NULL,
  txn_id TEXT UNIQUE,
  payment_url TEXT,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX tranzak_test_orders_account ON tranzak_test_orders(account_id, created_at DESC);
--> statement-breakpoint
CREATE TABLE test_payout_requests (
  id TEXT PRIMARY KEY NOT NULL,
  account_id TEXT NOT NULL,
  method TEXT NOT NULL,
  amount INTEGER NOT NULL,
  fee INTEGER NOT NULL,
  local_day TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  paypal_batch TEXT
);
--> statement-breakpoint
CREATE INDEX test_payout_requests_account ON test_payout_requests(account_id, created_at DESC);
