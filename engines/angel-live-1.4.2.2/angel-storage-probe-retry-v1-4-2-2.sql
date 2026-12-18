-- Single authorized infrastructure probe; no video/audio recording.
CREATE TABLE IF NOT EXISTS angel_recording_v1422_retry (
 id TEXT PRIMARY KEY CHECK(id='storage-probe-20261218'),
 state TEXT NOT NULL CHECK(state IN ('pending','running','complete','failed')),
 started_at INTEGER,
 finished_at INTEGER,
 s3_status INTEGER,
 binding_status TEXT,
 direct_binding_status TEXT,
 livekit_status TEXT,
 egress_status TEXT
);
INSERT OR IGNORE INTO angel_recording_v1422_retry(id,state) VALUES('storage-probe-20261218','pending');
