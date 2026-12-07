CREATE TABLE studios (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  live TEXT UNIQUE,
  created INTEGER NOT NULL,
  primary_camera INTEGER NOT NULL DEFAULT 1,
  program INTEGER NOT NULL DEFAULT 1,
  local_camera INTEGER NOT NULL DEFAULT 1,
  closed INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX studios_owner ON studios(owner,created);
CREATE TABLE studio_cameras (
  studio TEXT NOT NULL REFERENCES studios(id),
  number INTEGER NOT NULL CHECK(number BETWEEN 1 AND 4),
  channel TEXT NOT NULL UNIQUE,
  invitation TEXT UNIQUE,
  expires INTEGER NOT NULL DEFAULT 0,
  device TEXT,
  classification TEXT NOT NULL DEFAULT 'public',
  warning INTEGER NOT NULL DEFAULT 0,
  mode TEXT NOT NULL DEFAULT 'private',
  video INTEGER NOT NULL DEFAULT 1,
  audio INTEGER NOT NULL DEFAULT 0,
  prompt TEXT,
  PRIMARY KEY(studio,number)
);
CREATE TABLE studio_team (
  studio TEXT NOT NULL REFERENCES studios(id),
  account TEXT NOT NULL,
  rights TEXT NOT NULL,
  invitation TEXT UNIQUE,
  expires INTEGER NOT NULL DEFAULT 0,
  device TEXT,
  PRIMARY KEY(studio,account)
);
CREATE INDEX studio_team_account ON studio_team(account);
CREATE TABLE studio_requests (
  studio TEXT NOT NULL REFERENCES studios(id),
  number INTEGER NOT NULL,
  viewer TEXT NOT NULL,
  status TEXT NOT NULL,
  changed INTEGER NOT NULL,
  PRIMARY KEY(studio,number,viewer)
);
CREATE TABLE studio_access (
  channel TEXT NOT NULL,
  account TEXT NOT NULL,
  PRIMARY KEY(channel,account)
);
CREATE TABLE studio_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  studio TEXT NOT NULL REFERENCES studios(id),
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  number INTEGER,
  changed INTEGER NOT NULL
);
CREATE INDEX studio_log_recent ON studio_log(studio,id);
