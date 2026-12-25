-- Only daily HKT counters. No per-visitor or per-request rows.
CREATE TABLE IF NOT EXISTS daily_counts (
  day TEXT NOT NULL,
  event TEXT NOT NULL,
  lang TEXT NOT NULL,
  page TEXT NOT NULL,
  target TEXT NOT NULL,
  qa INTEGER NOT NULL CHECK (qa IN (0, 1)),
  total INTEGER NOT NULL CHECK (total > 0),
  PRIMARY KEY (day, event, lang, page, target, qa)
) WITHOUT ROWID;
