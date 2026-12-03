"""Ephemeral SQLite checks; never contacts Cloudflare or creates a real operator."""
import sqlite3
from pathlib import Path
import unittest
class SchemaTest(unittest.TestCase):
    def test_additive_schema_and_revision_audit(self):
        db=sqlite3.connect(':memory:')
        migration=Path('migrations/notebook/0001_editor.sql').read_text()
        db.executescript(migration);db.executescript(migration)
        self.assertEqual(db.execute('select count(*) from notebook_operators').fetchone()[0],0)
        self.assertEqual(db.execute('select count(*) from notebook_articles').fetchone()[0],0)
        db.execute("insert into notebook_articles(id,slug,document,created_at,updated_at) values('test','test','{}','test-time','test-time')")
        with self.assertRaises(sqlite3.IntegrityError):
            db.execute("insert into notebook_articles(id,slug,document,created_at,updated_at) values('other','test','{}','t','t')")
        with self.assertRaises(sqlite3.IntegrityError):db.execute("update notebook_articles set status='invented'")
        db.execute("update notebook_articles set revision=revision+1 where id='test' and revision=1")
        db.execute("insert into notebook_audit(article_id,actor_subject,action,revision,created_at) select 'test','test-actor','save-draft',2,'test-time' where changes()=1")
        self.assertEqual(db.execute('select count(*) from notebook_audit').fetchone()[0],1)
        db.execute("update notebook_articles set revision=revision+1 where id='test' and revision=1")
        db.execute("insert into notebook_audit(article_id,actor_subject,action,revision,created_at) select 'test','test-actor','save-draft',2,'test-time' where changes()=1")
        self.assertEqual(db.execute('select count(*) from notebook_audit').fetchone()[0],1)
if __name__=='__main__':unittest.main()
