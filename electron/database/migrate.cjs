const fs = require('node:fs')
const path = require('node:path')

function transaction(db, operation) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = operation()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

function migrate(db) {
  const revisions = [
    '001_init.sql',
    '002_workspace.sql',
    '003_categories.sql',
    '004_chat.sql',
    '005_optional_connections.sql',
    '006_model_preferences.sql',
    '007_workspace_projects.sql',
    '008_team.sql',
  ]
  db.exec(
    'CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT DEFAULT CURRENT_TIMESTAMP)',
  )
  const version =
    db.prepare('SELECT MAX(version) AS version FROM schema_migrations').get().version ?? 0
  if (version > revisions.length) throw Error('数据库版本过高，请升级工作室')
  for (let i = version; i < revisions.length; i++) {
    const sql = fs.readFileSync(path.join(__dirname, 'migrations', revisions[i]), 'utf8')
    transaction(db, () => {
      db.exec(sql)
      db.prepare('INSERT INTO schema_migrations(version) VALUES (?)').run(i + 1)
    })
  }
}

module.exports = { migrate, transaction }
