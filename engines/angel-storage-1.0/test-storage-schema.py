import sqlite3, pathlib, unittest
SQL=pathlib.Path(__file__).with_name('storage-schema.sql').read_text()
class Storage(unittest.TestCase):
 def setUp(self):
  self.db=sqlite3.connect(':memory:');self.db.executescript(SQL)
  self.db.execute("INSERT INTO angel_storage_accounts VALUES ('school','institution',1,100,100,30,1)")
  self.db.executemany("INSERT INTO angel_storage_members VALUES ('school',?,?,1)", [('a','teacher'),('b','teacher'),('s','student')])
 def reserve(self,id,actor='a',size=60,tracks=20,month='2026-12',expires=2000,mode='cloud'):
  self.db.execute("INSERT INTO angel_storage_reservations VALUES (?,'school',?,?,?,?,?,1000,?,'held')",(id,actor,month,mode,size,tracks,expires))
 def asset(self):
  self.db.execute("INSERT INTO angel_storage_assets VALUES ('file','r','private/key',50,1000,2000,'private')")
 def test_shared_quota(self):
  self.reserve('r')
  with self.assertRaises(sqlite3.IntegrityError):self.reserve('other','b')
  self.asset()
  self.reserve('other','b',size=50)
 def test_roles(self):
  with self.assertRaises(sqlite3.IntegrityError):self.reserve('r','s')
  with self.assertRaises(sqlite3.IntegrityError):self.reserve('r','unknown')
 def test_retention(self):
  with self.assertRaises(sqlite3.IntegrityError):self.reserve('r',expires=1000+31*86400000)
 def test_consumption_and_deletion(self):
  self.reserve('r',tracks=90)
  with self.assertRaises(sqlite3.IntegrityError):self.db.execute("UPDATE angel_storage_reservations SET state='consumed' WHERE id='r'")
  self.asset()
  self.db.execute("UPDATE angel_storage_assets SET state='delete_pending' WHERE id='file'")
  with self.assertRaises(sqlite3.IntegrityError):self.reserve('x',size=51)
  self.db.execute("UPDATE angel_storage_assets SET state='deleted' WHERE id='file'")
  with self.assertRaises(sqlite3.IntegrityError):self.reserve('x',size=100,tracks=11)
  self.reserve('x',size=100,tracks=10)
 def test_share_single_asset_and_revoke(self):
  self.reserve('r');self.asset()
  self.db.executemany("INSERT INTO angel_storage_acl VALUES ('file',?,2000,0)",[('a',),('b',),('s',),('outsider',)])
  self.assertEqual(self.db.execute('SELECT count(*) FROM angel_storage_access WHERE expires_at>1001').fetchone()[0],3)
  self.assertEqual(self.db.execute('SELECT count(*) FROM angel_storage_access WHERE expires_at>2000').fetchone()[0],0)
  self.db.execute("UPDATE angel_storage_acl SET revoked=1 WHERE user_id='s'")
  self.assertEqual(self.db.execute('SELECT count(*) FROM angel_storage_access').fetchone()[0],2)
  self.assertEqual(self.db.execute('SELECT sum(bytes) FROM angel_storage_assets').fetchone()[0],50)
 def test_hybrid(self):
  with self.assertRaises(sqlite3.IntegrityError):self.reserve('r',mode='hybrid',tracks=1)
  self.reserve('r',mode='hybrid',tracks=0)
 def test_release(self):
  self.reserve('r');self.db.execute("UPDATE angel_storage_reservations SET state='released' WHERE id='r'")
  self.reserve('other','b',size=100,tracks=100)
  with self.assertRaises(sqlite3.IntegrityError):self.db.execute("UPDATE angel_storage_reservations SET state='held' WHERE id='r'")
if __name__=='__main__':unittest.main(verbosity=2)
