ALTER TABLE messages ADD COLUMN tokens TEXT;
ALTER TABLE conversations ADD COLUMN summary TEXT NOT NULL DEFAULT '';
ALTER TABLE conversations ADD COLUMN summarized_through INTEGER NOT NULL DEFAULT 0;
ALTER TABLE tool_runs ADD COLUMN elapsed INTEGER;
ALTER TABLE tool_runs ADD COLUMN call_id TEXT;
CREATE INDEX tool_message ON tool_runs(message,id);
