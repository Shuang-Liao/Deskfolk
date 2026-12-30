CREATE TABLE employees (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  style INTEGER NOT NULL CHECK(style BETWEEN 0 AND 11)
) STRICT;

CREATE TABLE workstations (
  slot INTEGER PRIMARY KEY CHECK(slot BETWEEN 0 AND 11),
  employee_id INTEGER NOT NULL UNIQUE REFERENCES employees(id)
) STRICT;

CREATE TABLE preferences (
  key TEXT PRIMARY KEY CHECK(key IN ('live', 'tags', 'high')),
  value INTEGER NOT NULL CHECK(value IN (0, 1))
) STRICT;

CREATE TABLE projects (
  id INTEGER PRIMARY KEY,
  path TEXT NOT NULL UNIQUE
) STRICT;

-- Only threads created by this app have a local ownership record.
CREATE TABLE codex_sessions (
  id INTEGER PRIMARY KEY,
  thread_id TEXT NOT NULL UNIQUE,
  project_id INTEGER NOT NULL REFERENCES projects(id),
  slot INTEGER NOT NULL CHECK(slot BETWEEN 0 AND 12),
  writable INTEGER NOT NULL CHECK(writable IN (0, 1))
) STRICT;

-- The selected thread can also be an external (unowned) thread.
CREATE TABLE studio_selection (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  project_id INTEGER REFERENCES projects(id),
  watch_id TEXT
) STRICT;

CREATE TABLE town_progress (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  data TEXT NOT NULL CHECK(json_valid(data) AND json_type(data) = 'object')
) STRICT;
