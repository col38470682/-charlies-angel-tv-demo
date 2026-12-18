-- Run after storage-schema.sql + academic-passport/schema.sql; existing group tables required.
-- Never backfill group affiliation from a name or a mere membership.
CREATE TABLE IF NOT EXISTS angel_edu_group_links(
 group_id TEXT PRIMARY KEY REFERENCES chat_groups(id),
 institution TEXT NOT NULL REFERENCES angel_storage_accounts(id),
 linked_by TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE TRIGGER IF NOT EXISTS angel_edu_group_link_guard BEFORE INSERT ON angel_edu_group_links BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM chat_groups g JOIN angel_storage_members m ON m.user_id=g.admin_id AND m.account_id=NEW.institution
 JOIN angel_storage_accounts a ON a.id=m.account_id WHERE g.id=NEW.group_id AND g.admin_id=NEW.linked_by AND g.discoverable=0 AND a.kind='institution' AND a.active=1 AND m.active=1 AND m.role='admin')
 OR EXISTS(SELECT 1 FROM group_requests r WHERE r.group_id=NEW.group_id AND r.state='approved' AND NOT EXISTS(SELECT 1 FROM angel_storage_members m WHERE m.account_id=NEW.institution AND m.user_id=r.account_id AND m.active=1 AND (m.role!='student' OR EXISTS(SELECT 1 FROM angel_edu_enrollments e WHERE e.institution=m.account_id AND e.student=m.user_id AND e.state='active'))))
 THEN RAISE(ABORT,'private group and institution approval required') END;
END;
CREATE TRIGGER IF NOT EXISTS angel_edu_group_admit_insert BEFORE INSERT ON group_requests
WHEN NEW.state='approved' AND EXISTS(SELECT 1 FROM angel_edu_group_links WHERE group_id=NEW.group_id) BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM angel_edu_group_links l JOIN angel_storage_members m ON m.account_id=l.institution JOIN angel_storage_accounts a ON a.id=l.institution WHERE l.group_id=NEW.group_id AND a.active=1 AND m.user_id=NEW.account_id AND m.active=1 AND (m.role!='student' OR EXISTS(SELECT 1 FROM angel_edu_enrollments e WHERE e.institution=l.institution AND e.student=m.user_id AND e.state='active'))) THEN RAISE(ABORT,'academic membership required') END;
END;
CREATE TRIGGER IF NOT EXISTS angel_edu_group_admit_update BEFORE UPDATE OF state ON group_requests
WHEN NEW.state='approved' AND EXISTS(SELECT 1 FROM angel_edu_group_links WHERE group_id=NEW.group_id) BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM angel_edu_group_links l JOIN angel_storage_members m ON m.account_id=l.institution JOIN angel_storage_accounts a ON a.id=l.institution WHERE l.group_id=NEW.group_id AND a.active=1 AND m.user_id=NEW.account_id AND m.active=1 AND (m.role!='student' OR EXISTS(SELECT 1 FROM angel_edu_enrollments e WHERE e.institution=l.institution AND e.student=m.user_id AND e.state='active'))) THEN RAISE(ABORT,'academic membership required') END;
END;
CREATE TRIGGER IF NOT EXISTS angel_edu_group_private BEFORE UPDATE OF discoverable ON chat_groups WHEN NEW.discoverable!=0 AND EXISTS(SELECT 1 FROM angel_edu_group_links WHERE group_id=NEW.id)
BEGIN SELECT RAISE(ABORT,'academic group must remain private'); END;
CREATE TRIGGER IF NOT EXISTS angel_edu_group_leave AFTER UPDATE OF state ON angel_edu_enrollments WHEN OLD.state='active' AND NEW.state='archived' BEGIN
 UPDATE group_requests SET state='declined',removed_at=NEW.archived_at WHERE account_id=NEW.student AND group_id IN (SELECT group_id FROM angel_edu_group_links WHERE institution=NEW.institution) AND state='approved';
 DELETE FROM group_invitations WHERE account_id=NEW.student AND group_id IN (SELECT group_id FROM angel_edu_group_links WHERE institution=NEW.institution);
 DELETE FROM group_assignment_managers WHERE account_id=NEW.student AND group_id IN (SELECT group_id FROM angel_edu_group_links WHERE institution=NEW.institution);
END;
-- Reference original receipt, not a duplicate of the media nor its storage key.
CREATE TABLE IF NOT EXISTS angel_edu_receipt_records(
 id TEXT PRIMARY KEY, receipt_id TEXT NOT NULL UNIQUE REFERENCES group_assignment_receipts(id),
 enrollment TEXT NOT NULL REFERENCES angel_edu_enrollments(id),
 title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 140),
 kind TEXT NOT NULL CHECK(kind IN ('course','workshop','exam')),
 registered_by TEXT NOT NULL, registered_at INTEGER NOT NULL,
 individual_verified INTEGER NOT NULL CHECK(individual_verified IN (0,1))
);
CREATE TRIGGER IF NOT EXISTS angel_edu_receipt_guard BEFORE INSERT ON angel_edu_receipt_records BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM group_assignment_receipts r JOIN group_assignments a ON a.id=r.assignment_id JOIN angel_edu_group_links l ON l.group_id=a.group_id JOIN angel_edu_enrollments e ON e.institution=l.institution AND e.student=r.account_id JOIN angel_storage_members m ON m.account_id=e.institution WHERE r.id=NEW.receipt_id AND e.id=NEW.enrollment AND m.user_id=NEW.registered_by AND m.active=1 AND m.role IN ('admin','teacher')) THEN RAISE(ABORT,'institutional receipt provenance required') END;
END;
CREATE TABLE IF NOT EXISTS angel_edu_transfer_receipts(
 transfer_id TEXT NOT NULL REFERENCES angel_edu_transfers(id),
 record_id TEXT NOT NULL REFERENCES angel_edu_receipt_records(id),
 PRIMARY KEY(transfer_id,record_id)
);
CREATE TRIGGER IF NOT EXISTS angel_edu_transfer_receipt_guard BEFORE INSERT ON angel_edu_transfer_receipts BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM angel_edu_transfers t JOIN angel_edu_receipt_records r ON r.enrollment=t.origin WHERE t.id=NEW.transfer_id AND r.id=NEW.record_id AND t.state='requested' AND r.individual_verified=1) THEN RAISE(ABORT,'individual evidence from origin only') END;
END;
CREATE TRIGGER IF NOT EXISTS angel_edu_transfer_receipts_no_update BEFORE UPDATE ON angel_edu_transfer_receipts BEGIN SELECT RAISE(ABORT,'manifest immutable'); END;
CREATE TRIGGER IF NOT EXISTS angel_edu_transfer_receipts_no_delete BEFORE DELETE ON angel_edu_transfer_receipts WHEN (SELECT state FROM angel_edu_transfers WHERE id=OLD.transfer_id)!='requested' BEGIN SELECT RAISE(ABORT,'released manifest immutable'); END;
-- Separate academic publication request. Approval does not expose original receipt.
CREATE TABLE IF NOT EXISTS angel_edu_receipt_publications(
 id TEXT PRIMARY KEY, record_id TEXT NOT NULL REFERENCES angel_edu_receipt_records(id),
 student TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('requested','approved','declined','withdrawn','revoked')),
 created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL CHECK(expires_at>created_at),
 reviewer TEXT, review_at INTEGER, note TEXT,
 CHECK(state!='approved' OR (reviewer IS NOT NULL AND review_at IS NOT NULL AND note IS NOT NULL AND length(note) BETWEEN 1 AND 1000))
);
CREATE UNIQUE INDEX IF NOT EXISTS angel_edu_receipt_pub_open ON angel_edu_receipt_publications(record_id) WHERE state IN ('requested','approved');
CREATE TRIGGER IF NOT EXISTS angel_edu_receipt_pub_create BEFORE INSERT ON angel_edu_receipt_publications BEGIN
 SELECT CASE WHEN NEW.state!='requested' OR NOT EXISTS(SELECT 1 FROM angel_edu_receipt_records r JOIN angel_edu_enrollments e ON e.id=r.enrollment WHERE r.id=NEW.record_id AND e.student=NEW.student AND r.individual_verified=1) THEN RAISE(ABORT,'own verified work required') END;
END;
CREATE TRIGGER IF NOT EXISTS angel_edu_receipt_pub_review BEFORE UPDATE ON angel_edu_receipt_publications BEGIN
 SELECT CASE WHEN NEW.id!=OLD.id OR NEW.record_id!=OLD.record_id OR NEW.student!=OLD.student OR NEW.created_at!=OLD.created_at OR NEW.expires_at!=OLD.expires_at OR NOT ((OLD.state='requested' AND NEW.state IN ('approved','declined','withdrawn')) OR (OLD.state='approved' AND NEW.state IN ('withdrawn','revoked'))) THEN RAISE(ABORT,'invalid publication transition') END;
 SELECT CASE WHEN NEW.state IN ('approved','declined','revoked') AND (NEW.reviewer IS NULL OR NEW.reviewer=OLD.student OR NEW.review_at IS NULL OR NEW.review_at<OLD.created_at OR (NEW.state='approved' AND NEW.review_at>=OLD.expires_at) OR NOT EXISTS(SELECT 1 FROM angel_edu_receipt_records r JOIN angel_edu_enrollments e ON e.id=r.enrollment JOIN angel_storage_members m ON m.account_id=e.institution JOIN angel_storage_accounts a ON a.id=e.institution WHERE r.id=OLD.record_id AND m.user_id=NEW.reviewer AND m.role='admin' AND m.active=1 AND a.active=1)) THEN RAISE(ABORT,'institution review required') END;
END;
-- No public route, no copying private submissions into social feed.
CREATE TRIGGER IF NOT EXISTS angel_edu_receipt_record_immutable BEFORE UPDATE ON angel_edu_receipt_records
BEGIN SELECT RAISE(ABORT,'registered evidence immutable'); END;
CREATE TRIGGER IF NOT EXISTS angel_edu_group_link_immutable BEFORE UPDATE ON angel_edu_group_links
BEGIN SELECT RAISE(ABORT,'group affiliation immutable'); END;
