CREATE TABLE status_reactions (
  status_id TEXT NOT NULL REFERENCES statuses(id),
  account_id TEXT NOT NULL,
  reaction TEXT NOT NULL CHECK (reaction IN ('love','applause')),
  PRIMARY KEY (status_id,account_id)
);
