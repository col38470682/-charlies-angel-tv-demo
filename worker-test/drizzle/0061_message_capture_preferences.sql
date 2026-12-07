CREATE TABLE message_capture_preferences (
  account_id TEXT PRIMARY KEY NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('off', 'sensitive', 'conversation'))
);
