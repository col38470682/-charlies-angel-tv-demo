-- Apply after Angel Storage Engine 1.0. Trusted API only.
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS angel_edu_enrollments(
 id TEXT PRIMARY KEY, institution TEXT NOT NULL REFERENCES angel_storage_accounts(id),
 student TEXT NOT NULL, level TEXT NOT NULL CHECK(length(level) BETWEEN 1 AND 100),
 state TEXT NOT NULL CHECK(state IN ('active','archived')),
 created_at INTEGER NOT NULL, archived_at INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS angel_edu_active_enrollment ON angel_edu_enrollments(institution,student) WHERE state='active';
CREATE TABLE IF NOT EXISTS angel_edu_transfers(
 id TEXT PRIMARY KEY, student TEXT NOT NULL, origin TEXT NOT NULL REFERENCES angel_edu_enrollments(id),
 destination TEXT NOT NULL REFERENCES angel_storage_accounts(id),
 mode TEXT NOT NULL CHECK(mode IN ('transfer','parallel')),
 state TEXT NOT NULL DEFAULT 'requested' CHECK(state IN ('requested','released','approved','declined','cancelled')),
 created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL CHECK(expires_at>created_at),
 release_by TEXT, release_at INTEGER, review_by TEXT, review_at INTEGER,
 level TEXT, review_note TEXT,
 CHECK(state!='approved' OR (review_by IS NOT NULL AND review_at IS NOT NULL AND length(level) BETWEEN 1 AND 100 AND length(review_note) BETWEEN 1 AND 1000))
);
CREATE UNIQUE INDEX IF NOT EXISTS angel_edu_one_pending ON angel_edu_transfers(student) WHERE state IN ('requested','released');
CREATE TRIGGER IF NOT EXISTS angel_edu_transfer_create BEFORE INSERT ON angel_edu_transfers BEGIN
 SELECT CASE WHEN NEW.state!='requested' OR NOT EXISTS(SELECT 1 FROM angel_edu_enrollments e JOIN angel_storage_accounts a ON a.id=e.institution JOIN angel_storage_members m ON m.account_id=e.institution AND m.user_id=e.student WHERE e.id=NEW.origin AND e.student=NEW.student AND e.state='active' AND e.institution!=NEW.destination AND a.active=1 AND a.kind='institution' AND m.role='student' AND m.active=1)
 OR NOT EXISTS(SELECT 1 FROM angel_storage_accounts WHERE id=NEW.destination AND active=1 AND kind='institution')
 OR EXISTS(SELECT 1 FROM angel_edu_enrollments WHERE student=NEW.student AND institution=NEW.destination AND state='active')
 OR EXISTS(SELECT 1 FROM angel_storage_members WHERE account_id=NEW.destination AND user_id=NEW.student AND role!='student')
 THEN RAISE(ABORT,'invalid transfer request') END;
END;
CREATE TRIGGER IF NOT EXISTS angel_edu_transfer_guard BEFORE UPDATE ON angel_edu_transfers BEGIN
 SELECT CASE WHEN NEW.id!=OLD.id OR NEW.student!=OLD.student OR NEW.origin!=OLD.origin OR NEW.destination!=OLD.destination OR NEW.mode!=OLD.mode OR NEW.created_at!=OLD.created_at OR NEW.expires_at!=OLD.expires_at
 OR NOT ((OLD.state='requested' AND NEW.state IN ('released','cancelled','declined')) OR (OLD.state='released' AND NEW.state IN ('approved','cancelled','declined')))
 THEN RAISE(ABORT,'invalid transfer transition') END;
 SELECT CASE WHEN NEW.state='released' AND (NEW.release_at IS NULL OR NEW.release_at<OLD.created_at OR NEW.release_at>=OLD.expires_at OR NEW.release_by=OLD.student OR NOT EXISTS(SELECT 1 FROM angel_edu_enrollments e JOIN angel_storage_members m ON m.account_id=e.institution JOIN angel_storage_accounts a ON a.id=e.institution WHERE e.id=OLD.origin AND e.state='active' AND m.user_id=NEW.release_by AND m.role='admin' AND m.active=1 AND a.active=1))
 THEN RAISE(ABORT,'source authorization required') END;
 SELECT CASE WHEN OLD.state='released' AND (NEW.release_by IS NOT OLD.release_by OR NEW.release_at IS NOT OLD.release_at) THEN RAISE(ABORT,'release immutable') END;
 SELECT CASE WHEN NEW.state='approved' AND (NEW.review_at<OLD.release_at OR NEW.review_at>=OLD.expires_at OR NEW.review_by=OLD.student OR NEW.review_by=OLD.release_by OR NOT EXISTS(SELECT 1 FROM angel_storage_members m JOIN angel_storage_accounts a ON a.id=m.account_id WHERE m.account_id=OLD.destination AND m.user_id=NEW.review_by AND m.role='admin' AND m.active=1 AND a.active=1) OR NOT EXISTS(SELECT 1 FROM angel_edu_enrollments WHERE id=OLD.origin AND state='active') OR EXISTS(SELECT 1 FROM angel_storage_members WHERE account_id=OLD.destination AND user_id=OLD.student AND role!='student'))
 THEN RAISE(ABORT,'independent human review required') END;
END;
CREATE TRIGGER IF NOT EXISTS angel_edu_transfer_apply AFTER UPDATE OF state ON angel_edu_transfers WHEN NEW.state='approved' BEGIN
 INSERT INTO angel_edu_enrollments(id,institution,student,level,state,created_at) VALUES('transfer-'||NEW.id,NEW.destination,NEW.student,NEW.level,'active',NEW.review_at);
 INSERT INTO angel_storage_members(account_id,user_id,role,active) VALUES(NEW.destination,NEW.student,'student',1)
 ON CONFLICT(account_id,user_id) DO UPDATE SET active=1 WHERE role='student';
 UPDATE angel_edu_enrollments SET state='archived',archived_at=NEW.review_at WHERE id=NEW.origin AND NEW.mode='transfer';
 UPDATE angel_storage_members SET active=0 WHERE account_id=(SELECT institution FROM angel_edu_enrollments WHERE id=NEW.origin) AND user_id=NEW.student AND role='student' AND NEW.mode='transfer';
END;
-- A trusted institutional registrar registers an immutable private work reference.
-- Personal work belongs in the existing general publication workflow, not here.
CREATE TABLE IF NOT EXISTS angel_edu_works(
 id TEXT PRIMARY KEY, enrollment TEXT NOT NULL REFERENCES angel_edu_enrollments(id),
 kind TEXT NOT NULL CHECK(kind IN ('course','workshop','exam')), title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 140),
 asset_id TEXT NOT NULL REFERENCES angel_storage_assets(id), revision INTEGER NOT NULL CHECK(revision>=1),
 registered_by TEXT NOT NULL, UNIQUE(asset_id,revision)
);
CREATE TRIGGER IF NOT EXISTS angel_edu_work_register BEFORE INSERT ON angel_edu_works BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM angel_edu_enrollments e JOIN angel_storage_members m ON m.account_id=e.institution JOIN angel_storage_assets s ON s.id=NEW.asset_id JOIN angel_storage_reservations r ON r.id=s.reservation_id WHERE e.id=NEW.enrollment AND m.user_id=NEW.registered_by AND m.active=1 AND m.role IN ('admin','teacher') AND r.account_id=e.institution AND s.state='private')
 THEN RAISE(ABORT,'work provenance required') END;
END;
CREATE TABLE IF NOT EXISTS angel_edu_publication_requests(
 id TEXT PRIMARY KEY, work TEXT NOT NULL REFERENCES angel_edu_works(id), student TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('requested','approved','declined','withdrawn','revoked')),
 requested_at INTEGER NOT NULL, expires_at INTEGER NOT NULL CHECK(expires_at>requested_at),
 reviewer TEXT, reviewed_at INTEGER, note TEXT,
 CHECK(state!='approved' OR (reviewer IS NOT NULL AND reviewed_at IS NOT NULL AND length(note) BETWEEN 1 AND 1000))
);
CREATE UNIQUE INDEX IF NOT EXISTS angel_edu_work_one_open ON angel_edu_publication_requests(work) WHERE state IN ('requested','approved');
CREATE TRIGGER IF NOT EXISTS angel_edu_pub_request BEFORE INSERT ON angel_edu_publication_requests BEGIN
 SELECT CASE WHEN NEW.state!='requested' OR NOT EXISTS(SELECT 1 FROM angel_edu_works w JOIN angel_edu_enrollments e ON e.id=w.enrollment JOIN angel_storage_assets s ON s.id=w.asset_id WHERE w.id=NEW.work AND e.student=NEW.student AND s.state='private' AND s.expires_at>NEW.requested_at)
 THEN RAISE(ABORT,'student work ownership required') END;
END;
CREATE TRIGGER IF NOT EXISTS angel_edu_pub_guard BEFORE UPDATE ON angel_edu_publication_requests BEGIN
 SELECT CASE WHEN NEW.id!=OLD.id OR NEW.work!=OLD.work OR NEW.student!=OLD.student OR NEW.requested_at!=OLD.requested_at OR NEW.expires_at!=OLD.expires_at OR NOT ((OLD.state='requested' AND NEW.state IN ('approved','declined','withdrawn')) OR (OLD.state='approved' AND NEW.state IN ('revoked','withdrawn'))) THEN RAISE(ABORT,'invalid approval transition') END;
 SELECT CASE WHEN NEW.state IN ('approved','declined','revoked') AND (NEW.reviewer=OLD.student OR NEW.reviewed_at IS NULL OR NEW.reviewed_at<OLD.requested_at OR (NEW.state='approved' AND NEW.reviewed_at>=OLD.expires_at) OR NOT EXISTS(SELECT 1 FROM angel_edu_works w JOIN angel_edu_enrollments e ON e.id=w.enrollment JOIN angel_storage_members m ON m.account_id=e.institution JOIN angel_storage_accounts a ON a.id=e.institution WHERE w.id=OLD.work AND m.user_id=NEW.reviewer AND m.role='admin' AND m.active=1 AND a.active=1)) THEN RAISE(ABORT,'institutional authorization required') END;
END;
-- Approval is eligibility to prepare a sanitized derivative, NOT permission to directly publish the private source.
CREATE VIEW IF NOT EXISTS angel_edu_approved_works AS
 SELECT p.id,p.student,p.work,w.revision,MIN(p.expires_at,s.expires_at) AS expires_at
 FROM angel_edu_publication_requests p JOIN angel_edu_works w ON w.id=p.work JOIN angel_edu_enrollments e ON e.id=w.enrollment
 JOIN angel_storage_assets s ON s.id=w.asset_id JOIN angel_storage_accounts a ON a.id=e.institution
 WHERE p.state='approved' AND s.state='private' AND a.active=1;
