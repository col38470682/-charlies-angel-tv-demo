import sqlite3
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

class ShieldPolicy(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.db.executescript("""
          CREATE TABLE direct_message_options(account_id TEXT,peer_id TEXT,blocked INTEGER NOT NULL,PRIMARY KEY(account_id,peer_id));
          CREATE TABLE account_pages(id TEXT PRIMARY KEY,owner_id TEXT NOT NULL,actor_id TEXT UNIQUE NOT NULL);
          CREATE VIEW blocked_contact_pairs AS SELECT account_id viewer_id,peer_id FROM direct_message_options WHERE blocked=1;
          INSERT INTO account_pages VALUES('1','B','B1'),('2','B','B2'),('3','A','A1');
        """)
        for migration in ('0069_angel_shield_linked_pages.sql','0070_angel_shield_policy.sql'):
            self.db.executescript((ROOT/'drizzle'/migration).read_text())
    def block(self, peer='B'):
        self.db.execute('INSERT INTO direct_message_options(account_id,peer_id,blocked) VALUES(?,?,1) ON CONFLICT(account_id,peer_id) DO UPDATE SET blocked=1',('A',peer))
    def register(self, owner, device):
        self.db.execute('INSERT INTO angel_shield_verified_devices VALUES(?,?,unixepoch(),NULL)',(owner,device))
    def active(self):
        return self.db.execute('SELECT device_key,created_at,expires_at FROM angel_shield_active_device_restrictions').fetchall()
    def test_direction_future_page_and_visibility(self):
        self.block('B1')
        self.db.execute("INSERT INTO account_pages VALUES('4','B','B3')")
        rows=self.db.execute('SELECT blocker_id,blocked_id,shield_live_visible FROM angel_shield_directional_pairs').fetchall()
        self.assertEqual(set(rows),{('A',x,0) for x in ('B','B1','B2','B3')})
        self.db.execute("UPDATE direct_message_options SET shield_live_visible=1")
        self.assertEqual(self.db.execute('SELECT DISTINCT shield_live_visible FROM angel_shield_directional_pairs').fetchall(),[(1,)])
        self.assertFalse(self.db.execute("SELECT * FROM blocked_contact_pairs WHERE viewer_id='C'").fetchall())
    def test_device_duration_not_renewed(self):
        self.register('B','verified-device')
        self.register('C','unrelated-device')
        self.block('B1')
        row=self.active()[0]
        self.assertEqual(row[0],'verified-device')
        self.assertEqual(row[2]-row[1],2592000)
        self.block('B1')
        self.assertEqual(self.active(),[row])
        self.register('B','later-device')
        self.block('B1')
        self.assertEqual(self.active(),[row])
    def test_expiry_and_unblock(self):
        self.register('B','device')
        self.block()
        self.db.execute('UPDATE angel_shield_device_restrictions SET created_at=unixepoch()-2592000,expires_at=unixepoch()')
        self.assertEqual(self.active(),[])
        self.block()
        self.assertEqual(self.active(),[])
        self.db.execute("UPDATE direct_message_options SET blocked=0 WHERE account_id='A'")
        self.assertEqual(self.db.execute('SELECT * FROM angel_shield_device_restrictions').fetchall(),[])
        self.block()
        self.assertEqual(len(self.active()),1)
    def test_new_owner_cannot_extend_old_rule(self):
        self.register('B','device')
        self.block()
        self.register('C','device')
        self.assertEqual(len(self.active()),1)
        self.assertEqual(self.db.execute('SELECT blocker_id FROM angel_shield_active_device_restrictions').fetchall(),[('A',)])
    def test_unblock_resets_visibility_only_matching_rule(self):
        self.register('B','device')
        self.block()
        self.db.execute("INSERT INTO direct_message_options(account_id,peer_id,blocked) VALUES('C','B',1)")
        self.db.execute("UPDATE direct_message_options SET shield_live_visible=1 WHERE account_id='A'")
        self.db.execute("UPDATE direct_message_options SET blocked=0 WHERE account_id='A'")
        self.assertEqual(self.db.execute("SELECT shield_live_visible FROM direct_message_options WHERE account_id='A'").fetchone(),(0,))
        self.assertEqual(self.db.execute('SELECT blocker_id FROM angel_shield_active_device_restrictions').fetchall(),[('C',)])
if __name__=='__main__':
    unittest.main()
