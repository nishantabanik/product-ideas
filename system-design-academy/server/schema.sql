-- SysDesignAcademy Backend Schema (Cloudflare D1 / SQLite / Postgres compatible)

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  handle TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  email TEXT,
  password_hash TEXT,
  xp INTEGER DEFAULT 0,
  week_xp INTEGER DEFAULT 0,
  week TEXT DEFAULT '',
  solved_count INTEGER DEFAULT 0,
  leaderboard_opt_in INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS progress_snapshots (
  user_id TEXT PRIMARY KEY,
  snapshot_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS community_solutions (
  id TEXT PRIMARY KEY,
  problem_id TEXT NOT NULL,
  mode TEXT DEFAULT 'build',
  author_id TEXT NOT NULL,
  author_handle TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  score INTEGER,
  nodes_json TEXT NOT NULL,
  edges_json TEXT NOT NULL,
  upvotes INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS solution_comments (
  id TEXT PRIMARY KEY,
  solution_id TEXT NOT NULL,
  author_handle TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS classrooms (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  join_code TEXT UNIQUE NOT NULL,
  instructor_id TEXT NOT NULL,
  instructor_handle TEXT NOT NULL DEFAULT '',
  assigned_problems_json TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS classroom_members (
  classroom_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  handle TEXT NOT NULL,
  progress_pct INTEGER DEFAULT 0,
  PRIMARY KEY (classroom_id, user_id)
);

CREATE TABLE IF NOT EXISTS certificates (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  handle TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  xp INTEGER DEFAULT 0,
  solved_count INTEGER DEFAULT 0,
  issued_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_solutions_problem_id ON community_solutions(problem_id);
CREATE INDEX IF NOT EXISTS idx_comments_solution_id ON solution_comments(solution_id);
CREATE INDEX IF NOT EXISTS idx_certificates_handle ON certificates(handle);
