CREATE TABLE mcp_clients (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, digest TEXT NOT NULL UNIQUE, revoked INTEGER
) STRICT;
CREATE TABLE team_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
CREATE TABLE team_tasks (
  id TEXT PRIMARY KEY, client TEXT NOT NULL REFERENCES mcp_clients(id),
  goal TEXT NOT NULL, directory TEXT, state TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1,
  plan TEXT NOT NULL, summary TEXT NOT NULL DEFAULT '', updated INTEGER NOT NULL, created INTEGER NOT NULL
) STRICT;
CREATE INDEX tasks_by_client ON team_tasks(client, updated DESC);
CREATE TABLE task_requests (
  client TEXT NOT NULL REFERENCES mcp_clients(id), request TEXT NOT NULL, digest TEXT NOT NULL,
  task TEXT NOT NULL REFERENCES team_tasks(id), response TEXT NOT NULL, PRIMARY KEY(client,request)
) STRICT;
CREATE TABLE task_members (
  task TEXT NOT NULL REFERENCES team_tasks(id), member TEXT NOT NULL, employee INTEGER NOT NULL REFERENCES staff_profiles(id),
  thread INTEGER NOT NULL UNIQUE REFERENCES conversations(id), temporary INTEGER NOT NULL, PRIMARY KEY(task,member)
) STRICT;
CREATE INDEX team_employee ON task_members(employee);
CREATE TABLE task_jobs (
  id INTEGER PRIMARY KEY, task TEXT NOT NULL, job TEXT NOT NULL, member TEXT NOT NULL, instruction TEXT NOT NULL,
  dependencies TEXT NOT NULL, state TEXT NOT NULL, result TEXT NOT NULL DEFAULT '', error TEXT NOT NULL DEFAULT '',
  UNIQUE(task,job), FOREIGN KEY(task,member) REFERENCES task_members(task,member)
) STRICT;
CREATE TABLE task_events (
  id INTEGER PRIMARY KEY, task TEXT NOT NULL REFERENCES team_tasks(id), created INTEGER NOT NULL,
  kind TEXT NOT NULL, detail TEXT NOT NULL
) STRICT;
CREATE INDEX task_timeline ON task_events(task,id);
CREATE TABLE task_outputs (
  id INTEGER PRIMARY KEY, job INTEGER NOT NULL REFERENCES task_jobs(id), file TEXT NOT NULL, version TEXT NOT NULL
) STRICT;
CREATE TABLE resource_versions (
  source TEXT PRIMARY KEY, kind TEXT NOT NULL, detail TEXT NOT NULL,
  skill INTEGER REFERENCES skills(id) ON DELETE CASCADE,
  server INTEGER REFERENCES mcp_servers(id) ON DELETE CASCADE,
  directory TEXT NOT NULL, installed INTEGER NOT NULL
) STRICT;
