CREATE TABLE IF NOT EXISTS notebook_views (
 view_id TEXT PRIMARY KEY,
 visitor_id TEXT NOT NULL,
 slug TEXT NOT NULL,
 category TEXT NOT NULL,
 source TEXT NOT NULL,
 started_at TEXT NOT NULL,
 active_seconds INTEGER NOT NULL DEFAULT 0 CHECK(active_seconds BETWEEN 0 AND 7200),
 scroll INTEGER NOT NULL DEFAULT 0 CHECK(scroll BETWEEN 0 AND 100)
);
CREATE INDEX IF NOT EXISTS notebook_views_date ON notebook_views(started_at);
CREATE INDEX IF NOT EXISTS notebook_views_slug_date ON notebook_views(slug,started_at);
