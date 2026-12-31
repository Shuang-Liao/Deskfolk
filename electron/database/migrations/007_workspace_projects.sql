-- Keep the workspace's directory grants separate from the legacy Codex monitor.
CREATE TABLE workspace_projects (
  project INTEGER PRIMARY KEY REFERENCES projects(id),
  active INTEGER NOT NULL DEFAULT 0 CHECK(active IN (0, 1))
) STRICT;
CREATE UNIQUE INDEX one_active_workspace_project ON workspace_projects(active) WHERE active=1;
INSERT INTO workspace_projects(project)
  SELECT DISTINCT project FROM conversations WHERE project IS NOT NULL;
