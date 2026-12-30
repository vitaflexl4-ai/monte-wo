-- Non-identifying daily totals, retained separately from 90-day pseudonymous detail.
CREATE TABLE IF NOT EXISTS notebook_daily (
 day TEXT NOT NULL,
 slug TEXT NOT NULL,
 category TEXT NOT NULL,
 source TEXT NOT NULL,
 views INTEGER NOT NULL,
 active_seconds INTEGER NOT NULL,
 engaged INTEGER NOT NULL,
 completed INTEGER NOT NULL,
 scroll25 INTEGER NOT NULL,
 scroll50 INTEGER NOT NULL,
 scroll75 INTEGER NOT NULL,
 scroll90 INTEGER NOT NULL,
 PRIMARY KEY(day,slug,category,source)
);
CREATE TABLE IF NOT EXISTS notebook_measurement_settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
INSERT OR IGNORE INTO notebook_measurement_settings(key,value) VALUES('history_available_from',date('now'));
