import pathlib, sqlite3, unittest
root=pathlib.Path(__file__).resolve().parent.parent
class Bridge(unittest.TestCase):
 def setUp(self):
  self.d=sqlite3.connect(':memory:')
  self.d.executescript("""
   CREATE TABLE chat_groups(id TEXT PRIMARY KEY,admin_id TEXT,discoverable INTEGER);
   CREATE TABLE group_requests(group_id TEXT,account_id TEXT,state TEXT,removed_at INTEGER,PRIMARY KEY(group_id,account_id));
   CREATE TABLE group_invitations(group_id TEXT,account_id TEXT);
   CREATE TABLE group_assignment_managers(group_id TEXT,account_id TEXT);
   CREATE TABLE group_assignments(id TEXT PRIMARY KEY,group_id TEXT);
   CREATE TABLE group_assignment_receipts(id TEXT PRIMARY KEY,assignment_id TEXT,account_id TEXT,storage_key TEXT);
  """)
  for local,repo in [('angel-storage-engine/storage-schema.sql','angel-storage-1.0/storage-schema.sql'),('angel-academic-passport/schema.sql','angel-academic-passport-1.0/schema.sql'),('angel-education-bridge/bridge.sql','angel-group-education-bridge-1.0/bridge.sql')]:
   file=root/local if (root/local).exists() else root/repo
   self.d.executescript(file.read_text())
  d=self.d
  d.executemany("INSERT INTO angel_storage_accounts VALUES (?,'institution',1,1000000,1000,30,1)",[('school-a',),('school-b',)])
  d.executemany("INSERT INTO angel_storage_members VALUES (?,?,?,1)", [('school-a','admin-a','admin'),('school-b','admin-b','admin'),('school-a','student','student'),('school-a','teacher','teacher')])
  d.execute("INSERT INTO angel_edu_enrollments VALUES('e-a','school-a','student','L1','active',1000,NULL)")
  d.executemany("INSERT INTO chat_groups VALUES (?,'admin-a',?)",[('class',0),('family',0),('public',1)])
  d.executemany("INSERT INTO group_requests VALUES (?,'student','approved',NULL)",[('class',),('family',)])
  d.execute("INSERT INTO angel_edu_group_links VALUES('class','school-a','admin-a',1000)")
  d.executemany("INSERT INTO group_assignments VALUES (?,?)",[('course','class'),('private','family')])
  d.executemany("INSERT INTO group_assignment_receipts VALUES (?,?,'student',?)",[('r-course','course','secret-course'),('r-personal','private','secret-private')])
  d.execute("INSERT INTO angel_edu_receipt_records VALUES('work','r-course','e-a','Poterie','workshop','teacher',1001,1)")
 def request(self,mode='transfer'):
  self.d.execute("INSERT INTO angel_edu_transfers(id,student,origin,destination,mode,created_at,expires_at) VALUES('t','student','e-a','school-b',?,1002,9999)",(mode,))
 def release(self):
  self.d.execute("UPDATE angel_edu_transfers SET state='released',release_by='admin-a',release_at=1003 WHERE id='t'")
 def approve(self):
  self.d.execute("UPDATE angel_edu_transfers SET state='approved',review_by='admin-b',review_at=1004,level='L2',review_note='Évaluation humaine' WHERE id='t'")
 def test_transfer_only_academic_membership(self):
  self.request()
  self.d.execute("INSERT INTO angel_edu_transfer_receipts VALUES('t','work')")
  self.d.execute("INSERT INTO group_invitations VALUES('class','student')")
  self.d.execute("INSERT INTO group_assignment_managers VALUES('class','student')")
  self.release();self.approve()
  self.assertEqual(self.d.execute("SELECT institution,level FROM angel_edu_enrollments WHERE state='active'").fetchall(),[('school-b','L2')])
  self.assertEqual(self.d.execute("SELECT group_id,state FROM group_requests ORDER BY group_id").fetchall(),[('class','declined'),('family','approved')])
  self.assertEqual(self.d.execute("SELECT count(*) FROM group_invitations").fetchone()[0],0)
  self.assertEqual(self.d.execute("SELECT count(*) FROM group_assignment_managers").fetchone()[0],0)
  self.assertEqual(self.d.execute("SELECT count(*) FROM group_assignment_receipts").fetchone()[0],2)
  with self.assertRaises(sqlite3.IntegrityError):self.d.execute("UPDATE group_requests SET state='approved' WHERE group_id='class'")
 def test_parallel_keeps_group(self):
  self.request('parallel');self.release();self.approve()
  self.assertEqual(self.d.execute("SELECT count(*) FROM angel_edu_enrollments WHERE state='active'").fetchone()[0],2)
  self.assertEqual(self.d.execute("SELECT state FROM group_requests WHERE group_id='class'").fetchone()[0],'approved')
 def test_refusal_preserves_account(self):
  self.request();self.d.execute("UPDATE angel_edu_transfers SET state='declined' WHERE id='t'")
  self.assertEqual(self.d.execute("SELECT state FROM angel_edu_enrollments WHERE id='e-a'").fetchone()[0],'active')
 def test_human_review_not_bypassed(self):
  self.request()
  with self.assertRaises(sqlite3.IntegrityError):self.approve()
  with self.assertRaises(sqlite3.IntegrityError):self.d.execute("UPDATE angel_edu_transfers SET state='released',release_by='student',release_at=1003 WHERE id='t'")
  self.release()
  with self.assertRaises(sqlite3.IntegrityError):self.d.execute("UPDATE angel_edu_transfers SET state='approved',review_by='admin-a',review_at=1004,level='L2',review_note='x' WHERE id='t'")
 def test_personal_work_not_transferred(self):
  with self.assertRaises(sqlite3.IntegrityError):self.d.execute("INSERT INTO angel_edu_receipt_records VALUES('bad','r-personal','e-a','Personnel','exam','teacher',1001,1)")
 def test_public_group_not_linked(self):
  with self.assertRaises(sqlite3.IntegrityError):self.d.execute("INSERT INTO angel_edu_group_links VALUES('public','school-a','admin-a',1000)")
  with self.assertRaises(sqlite3.IntegrityError):self.d.execute("UPDATE chat_groups SET discoverable=1 WHERE id='class'")
 def test_manifest_frozen(self):
  self.request();self.d.execute("INSERT INTO angel_edu_transfer_receipts VALUES('t','work')");self.release()
  with self.assertRaises(sqlite3.IntegrityError):self.d.execute("DELETE FROM angel_edu_transfer_receipts WHERE transfer_id='t'")
  with self.assertRaises(sqlite3.IntegrityError):self.d.execute("UPDATE angel_edu_receipt_records SET title='x' WHERE id='work'")
 def test_publication_double_approval(self):
  with self.assertRaises(sqlite3.IntegrityError):self.d.execute("INSERT INTO angel_edu_receipt_publications(id,record_id,student,state,created_at,expires_at) VALUES('p','work','stranger','requested',1002,9999)")
  self.d.execute("INSERT INTO angel_edu_receipt_publications(id,record_id,student,state,created_at,expires_at) VALUES('p','work','student','requested',1002,9999)")
  with self.assertRaises(sqlite3.IntegrityError):self.d.execute("UPDATE angel_edu_receipt_publications SET state='approved',reviewer='student',review_at=1003,note='x' WHERE id='p'")
  self.d.execute("UPDATE angel_edu_receipt_publications SET state='approved',reviewer='admin-a',review_at=1003,note='Copie autorisée' WHERE id='p'")
  self.d.execute("UPDATE angel_edu_receipt_publications SET state='withdrawn' WHERE id='p'")
  self.assertEqual(self.d.execute("SELECT state FROM angel_edu_receipt_publications").fetchone()[0],'withdrawn')
 def test_external_group_join(self):
  with self.assertRaises(sqlite3.IntegrityError):self.d.execute("INSERT INTO group_requests VALUES('class','stranger','approved',NULL)")
  self.d.execute("INSERT INTO group_requests VALUES('family','stranger','approved',NULL)")
if __name__=='__main__':unittest.main(verbosity=2)
