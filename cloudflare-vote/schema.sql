-- 候選人資料表（支援預設名單與網頁即時提名）
CREATE TABLE IF NOT EXISTS candidates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL CHECK (category IN ('king', 'queen')),
  name TEXT NOT NULL,
  dept TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  nominated_by TEXT NOT NULL DEFAULT 'official',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(category, name, dept)
);

-- 投票紀錄表（每位學號在舞王、舞后各可投 1 票）
CREATE TABLE IF NOT EXISTS votes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL CHECK (category IN ('king', 'queen')),
  candidate_id INTEGER NOT NULL,
  voter_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(category, voter_id),
  FOREIGN KEY (candidate_id) REFERENCES candidates(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_votes_candidate ON votes(candidate_id);
CREATE INDEX IF NOT EXISTS idx_candidates_category ON candidates(category);
