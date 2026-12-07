CREATE TABLE status_reports (
  status_id TEXT NOT NULL REFERENCES statuses(id),
  account_id TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (length(reason) BETWEEN 1 AND 300),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (status_id,account_id)
);
