-- Notebook-only additive migration. Apply ONLY to an approved dedicated Notebook DB.
-- Never apply this folder to the waitlist, Intelligence, Flex AI or mobile database.
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS notebook_operators (
 subject TEXT PRIMARY KEY,
 email TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role='owner'),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1))
);
CREATE TABLE IF NOT EXISTS notebook_articles (
 id TEXT PRIMARY KEY,
 slug TEXT UNIQUE NOT NULL,
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','in-review','approved','published','archived')),
 revision INTEGER NOT NULL DEFAULT 1,
 document TEXT NOT NULL CHECK(json_valid(document)),
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 approved_at TEXT,
 approved_by TEXT,
 published_at TEXT,
 published_revision INTEGER,
 publication_commit TEXT
);
CREATE INDEX IF NOT EXISTS notebook_articles_status_updated ON notebook_articles(status,updated_at);
CREATE TABLE IF NOT EXISTS notebook_audit (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 article_id TEXT NOT NULL REFERENCES notebook_articles(id),
 actor_subject TEXT NOT NULL,
 action TEXT NOT NULL,
 revision INTEGER NOT NULL,
 created_at TEXT NOT NULL
);
-- No operators seeded: bind a verified Access subject to the approved owner deliberately.
-- No articles, views, readers, research or statistics seeded.
