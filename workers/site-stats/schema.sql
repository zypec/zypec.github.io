-- The downloads the worker sends on, one row a day for each project and where they came from.
-- Run once: npx wrangler d1 execute zypec-downloads --remote --file=schema.sql
CREATE TABLE IF NOT EXISTS downloads (
  day TEXT NOT NULL,
  project TEXT NOT NULL,
  source TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, project, source)
);
