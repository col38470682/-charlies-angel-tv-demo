"""Regression test for Angel Shield linked-page block propagation."""
import pathlib
import sqlite3
import unittest

MIGRATION = pathlib.Path(__file__).resolve().parents[1] / "drizzle" / "0069_angel_shield_linked_pages.sql"

class LinkedPageBlockTest(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.executescript("""
        CREATE TABLE direct_message_options(account_id TEXT, peer_id TEXT, blocked INTEGER, PRIMARY KEY(account_id,peer_id));
        CREATE TABLE account_pages(id TEXT PRIMARY KEY NOT NULL, owner_id TEXT NOT NULL, actor_id TEXT NOT NULL UNIQUE);
        CREATE INDEX account_pages_owner ON account_pages(owner_id);
        CREATE VIEW blocked_contact_pairs AS
          SELECT account_id viewer_id, peer_id FROM direct_message_options WHERE blocked=1
          UNION ALL SELECT peer_id, account_id FROM direct_message_options WHERE blocked=1;
        INSERT INTO account_pages VALUES ('1','B','B1'),('2','B','B2'),('3','A','A1'),('4','C','C1');
        INSERT INTO direct_message_options VALUES ('A','B',1);
        """)
        self.db.executescript(MIGRATION.read_text())
    def blocked(self,a,b):
        return bool(self.db.execute("SELECT EXISTS(SELECT 1 FROM blocked_contact_pairs WHERE viewer_id=? AND peer_id=?)",(a,b)).fetchone()[0])
    def test_existing_and_new_pages(self):
        for b in ("B","B1","B2"):
            self.assertTrue(self.blocked("A",b))
            self.assertTrue(self.blocked(b,"A"))
        self.db.execute("INSERT INTO account_pages VALUES ('5','B','B3')")
        self.assertTrue(self.blocked("A","B3"))
    def test_unrelated_and_blocker_page(self):
        for c in ("C","C1","A1"):
            self.assertFalse(self.blocked("A",c))
        self.assertFalse(self.blocked("A1","B"))
        self.assertFalse(self.blocked("A","A"))
    def test_block_linked_page(self):
        self.db.execute("UPDATE direct_message_options SET blocked=0")
        self.db.execute("INSERT INTO direct_message_options VALUES ('A','B1',1)")
        self.assertTrue(self.blocked("A","B"))
        self.assertTrue(self.blocked("A","B2"))
    def test_unblock_and_overlapping_blocks(self):
        self.db.execute("INSERT INTO direct_message_options VALUES ('A','B2',1)")
        self.db.execute("UPDATE direct_message_options SET blocked=0 WHERE peer_id='B'")
        self.assertTrue(self.blocked("A","B1"))
        self.db.execute("UPDATE direct_message_options SET blocked=0")
        self.assertFalse(self.blocked("A","B1"))
        self.assertFalse(self.blocked("B","A"))

if __name__ == "__main__":
    unittest.main()
