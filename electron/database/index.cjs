const path = require('node:path')
const { DatabaseSync } = require('node:sqlite')
const { migrate } = require('./migrate.cjs')
const { employeeRepository } = require('../repositories/employee.cjs')
const { sessionRepository } = require('../repositories/session.cjs')

function openDatabase(dataDir) {
  const db = new DatabaseSync(path.join(dataDir, 'studio.db'))
  try {
    db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000')
    migrate(db)
    const sessions = sessionRepository(db)
    sessions.importLegacy(dataDir)
    return { sessions, storage: employeeRepository(db), close: () => db.close() }
  } catch (error) {
    db.close()
    throw error
  }
}
module.exports = { openDatabase }
