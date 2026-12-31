-- Keep v1's demo employees, town and Codex slot history intact.
CREATE TABLE connections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL, kind TEXT NOT NULL, url TEXT NOT NULL,
  models TEXT NOT NULL, secret BLOB, enabled INTEGER NOT NULL DEFAULT 1
) STRICT;
CREATE TABLE staff_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL, role TEXT NOT NULL, style INTEGER NOT NULL CHECK(style BETWEEN 0 AND 11),
  prompt TEXT NOT NULL, connection INTEGER NOT NULL REFERENCES connections(id), model TEXT NOT NULL,
  skills TEXT NOT NULL DEFAULT '[]', grants TEXT NOT NULL DEFAULT '[]'
) STRICT;
CREATE TABLE staff_desks (
  employee INTEGER PRIMARY KEY REFERENCES staff_profiles(id) ON DELETE CASCADE,
  position INTEGER NOT NULL UNIQUE CHECK(position >= 0)
) STRICT;
CREATE TABLE skills (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE NOT NULL, description TEXT NOT NULL,
  source TEXT NOT NULL, version TEXT NOT NULL, directory TEXT NOT NULL
) STRICT;
CREATE TABLE skill_copies (
  employee INTEGER REFERENCES staff_profiles(id) ON DELETE CASCADE,
  skill INTEGER REFERENCES skills(id), directory TEXT NOT NULL, version TEXT NOT NULL,
  PRIMARY KEY(employee,skill)
) STRICT;
CREATE TABLE mcp_servers (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, kind TEXT NOT NULL, address TEXT NOT NULL,
  args TEXT NOT NULL, envKey TEXT NOT NULL, secret BLOB, tools TEXT NOT NULL, trusted TEXT NOT NULL
) STRICT;
CREATE TABLE conversations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  employee INTEGER NOT NULL REFERENCES staff_profiles(id),
  project INTEGER REFERENCES projects(id), connection INTEGER NOT NULL REFERENCES connections(id),
  model TEXT NOT NULL, title TEXT NOT NULL, opened INTEGER NOT NULL, created INTEGER NOT NULL
) STRICT;
CREATE INDEX conversation_groups ON conversations(employee,project,opened);
CREATE TABLE messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT, conversation INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL, content TEXT NOT NULL, state TEXT NOT NULL, created INTEGER NOT NULL
) STRICT;
CREATE INDEX thread_history ON messages(conversation,id);
CREATE TABLE tool_runs (
  id INTEGER PRIMARY KEY, message INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  name TEXT NOT NULL, state TEXT NOT NULL, created INTEGER NOT NULL
) STRICT;
