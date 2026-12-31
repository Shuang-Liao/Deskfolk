const path = require('node:path')
const fs = require('node:fs')
const { DatabaseSync } = require('node:sqlite')
const { migrate } = require('./migrate.cjs')
const { employeeRepository } = require('../repositories/employee.cjs')
const { sessionRepository } = require('../repositories/session.cjs')

function openDatabase(dataDir) {
  const db = new DatabaseSync(path.join(dataDir, 'studio.db'))
  const backup = path.join(dataDir, 'studio-before-workspace.db')
  try {
    db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000')
    const initialized = db
      .prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='schema_migrations'")
      .get()
    if (
      initialized &&
      db.prepare('SELECT MAX(version) AS v FROM schema_migrations').get().v === 1 &&
      !fs.existsSync(backup)
    ) {
      db.prepare('VACUUM INTO ?').run(backup)
    }
    const beforeTeam = path.join(dataDir, 'studio-before-team.db')
    if (
      initialized &&
      db.prepare('SELECT MAX(version) AS v FROM schema_migrations').get().v <= 7 &&
      !fs.existsSync(beforeTeam)
    )
      db.prepare('VACUUM INTO ?').run(beforeTeam)
    migrate(db)
    const sessions = sessionRepository(db)
    sessions.importLegacy(dataDir)
    return { db, sessions, storage: employeeRepository(db), close: () => db.close() }
  } catch (error) {
    db.close()
    throw error
  }
}
module.exports = { openDatabase }
