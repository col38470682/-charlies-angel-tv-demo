ALTER TABLE private_lives ADD COLUMN heart_count INTEGER NOT NULL DEFAULT 0;

UPDATE private_lives SET heart_count=COALESCE((
  SELECT SUM(CASE WHEN body='❤️' THEN 1 ELSE CAST(substr(body,length('❤️ × ')+1) AS INTEGER) END)
  FROM live_interactions
  WHERE room=private_lives.room AND kind='reaction' AND (body='❤️' OR body LIKE '❤️ × %')
),0);

CREATE TRIGGER live_count_hearts AFTER INSERT ON live_interactions
WHEN NEW.kind='reaction' AND (NEW.body='❤️' OR NEW.body LIKE '❤️ × %')
BEGIN
  UPDATE private_lives
  SET heart_count=heart_count+CASE WHEN NEW.body='❤️' THEN 1 ELSE CAST(substr(NEW.body,length('❤️ × ')+1) AS INTEGER) END
  WHERE room=NEW.room;
END;
