CREATE TABLE live_session_activity (
  room TEXT NOT NULL REFERENCES private_lives(room) ON DELETE CASCADE,
  account_id TEXT NOT NULL,
  category TEXT NOT NULL CHECK(category IN ('sharing','interactions','gifts')),
  detail TEXT NOT NULL,
  total INTEGER NOT NULL,
  last_at INTEGER NOT NULL,
  PRIMARY KEY(room,account_id,category,detail)
);

CREATE TRIGGER live_session_activity_add AFTER INSERT ON live_interactions
BEGIN
  INSERT INTO live_session_activity(room,account_id,category,detail,total,last_at)
  VALUES (
    NEW.room,NEW.account_id,
    CASE WHEN NEW.kind='gift' THEN 'gifts' ELSE 'interactions' END,
    CASE WHEN NEW.kind='gift' THEN NEW.body WHEN NEW.kind='comment' THEN 'comment'
      WHEN NEW.body='❤️' OR NEW.body LIKE '❤️ × %' THEN 'heart' ELSE NEW.body END,
    CASE WHEN NEW.kind='reaction' AND NEW.body LIKE '❤️ × %'
      THEN CAST(substr(NEW.body,length('❤️ × ')+1) AS INTEGER) ELSE 1 END,
    NEW.created_at
  )
  ON CONFLICT(room,account_id,category,detail) DO UPDATE SET
    total=total+excluded.total,last_at=max(last_at,excluded.last_at);
END;

CREATE TABLE live_individual_codes (
  room TEXT NOT NULL,
  account_id TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  PRIMARY KEY(room,account_id),
  FOREIGN KEY(room,account_id) REFERENCES live_invitations(room,account_id) ON DELETE CASCADE
);
