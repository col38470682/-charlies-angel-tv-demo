import re
import sqlite3
from pathlib import Path
import unittest

BASE = Path(__file__).resolve().parents[1]
source = (BASE / 'worker/relationships.mjs').read_text()
SQL = re.search(r'INSERT INTO live_participant_follow_events .*?ON CONFLICT DO NOTHING', source, re.S).group()
SQL = SQL.replace('${allowed}', 'NOT EXISTS(SELECT 1 FROM blocked_contact_pairs WHERE viewer_id=?1 AND peer_id=?2)').replace('${privateAccount}', "EXISTS(SELECT 1 FROM account_privacy WHERE account_id=?2 AND mode='private')")

class FollowEvents(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.db.executescript('''CREATE TABLE private_lives(room TEXT,started INTEGER,ended INTEGER,expires_at INTEGER,host_id TEXT); CREATE TABLE live_invitations(room TEXT,account_id TEXT,stage_seat INTEGER,revoked INTEGER,state TEXT,admission_device TEXT,admission_until INTEGER); CREATE TABLE account_follows(follower_id TEXT,followed_id TEXT); CREATE TABLE account_privacy(account_id TEXT,mode TEXT); CREATE TABLE blocked_contact_pairs(viewer_id TEXT,peer_id TEXT); INSERT INTO private_lives VALUES('r',1,0,100,'h'); INSERT INTO live_invitations VALUES('r','s',1,0,'joined',NULL,NULL);''')
        self.db.executescript((BASE/'drizzle/0066_live_participant_follow_events.sql').read_text())
    def add(self, viewer='v', target='h', time=10):
        self.db.execute(SQL,(viewer,target,'r',time))
    def count(self):
        return self.db.execute('SELECT count(*) FROM live_participant_follow_events').fetchone()[0]
    def test_deduplication_and_stage(self):
        self.add(); self.add(); self.add(target='s'); self.assertEqual(self.count(),2)
    def test_already_following(self):
        self.db.execute("INSERT INTO account_follows VALUES('v','h')"); self.add(); self.assertEqual(self.count(),0)
    def test_private_blocked_inactive(self):
        self.db.execute("INSERT INTO account_privacy VALUES('h','private')"); self.add(); self.db.execute('DELETE FROM account_privacy'); self.db.execute("INSERT INTO blocked_contact_pairs VALUES('v','h')"); self.add(); self.add(target='unknown'); self.add(target='s',time=101); self.assertEqual(self.count(),0)

if __name__ == '__main__': unittest.main()
