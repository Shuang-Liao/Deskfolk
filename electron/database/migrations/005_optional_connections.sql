-- Retain primary keys and dependent rows (desks, skill copies, messages and runs).
ALTER TABLE staff_profiles ADD COLUMN optional_connection INTEGER REFERENCES connections(id) ON DELETE SET NULL;
UPDATE staff_profiles SET optional_connection=connection;
ALTER TABLE staff_profiles DROP COLUMN connection;
ALTER TABLE staff_profiles RENAME COLUMN optional_connection TO connection;

ALTER TABLE conversations ADD COLUMN connection_name TEXT NOT NULL DEFAULT '';
ALTER TABLE conversations ADD COLUMN original_connection INTEGER REFERENCES connections(id) ON DELETE SET NULL;
UPDATE conversations SET original_connection=connection,
  connection_name=(SELECT name FROM connections WHERE id=conversations.connection);
ALTER TABLE conversations DROP COLUMN connection;
ALTER TABLE conversations RENAME COLUMN original_connection TO connection;
CREATE INDEX staff_connection ON staff_profiles(connection);
CREATE INDEX conversation_connection ON conversations(connection);
ALTER TABLE connections ADD COLUMN source_app TEXT;
ALTER TABLE connections ADD COLUMN source_provider TEXT;
CREATE UNIQUE INDEX connection_origin ON connections(source_provider) WHERE source_provider IS NOT NULL;
