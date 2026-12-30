const fs = require('node:fs')
const path = require('node:path')
const { transaction } = require('../database/migrate.cjs')

const validThread = (id) => typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id)
function sessionRepository(db) {
  const select = db.prepare(`SELECT p.path AS dir, s.watch_id AS watchId
    FROM studio_selection s LEFT JOIN projects p ON p.id=s.project_id WHERE s.id=1`)
  const lookup = db.prepare(`SELECT p.path AS dir, s.slot, s.writable
    FROM codex_sessions s JOIN projects p ON p.id=s.project_id WHERE s.thread_id=?`)
  const addProject = db.prepare(
    'INSERT INTO projects(path) VALUES (?) ON CONFLICT(path) DO NOTHING',
  )
  const findProject = db.prepare('SELECT id FROM projects WHERE path=?')
  function projectId(dir) {
    if (!dir) return null
    if (typeof dir !== 'string' || !path.isAbsolute(dir)) throw Error('项目目录格式错误')
    addProject.run(dir)
    return findProject.get(dir).id
  }

  function remember(id, meta) {
    if (
      !validThread(id) ||
      !meta ||
      !Number.isInteger(meta.slot) ||
      meta.slot < 0 ||
      meta.slot > 12 ||
      (meta.writable !== undefined && typeof meta.writable !== 'boolean')
    )
      throw Error('会话关联格式错误')
    db.prepare(
      `INSERT INTO codex_sessions(thread_id,project_id,slot,writable) VALUES (?,?,?,?)`,
    ).run(id, projectId(meta.dir), meta.slot, meta.writable === true ? 1 : 0)
  }

  function selectThread(dir, watchId) {
    if (watchId != null && !validThread(watchId)) throw Error('会话编号格式错误')
    db.prepare(
      `INSERT INTO studio_selection(id,project_id,watch_id) VALUES (1,?,?)
      ON CONFLICT(id) DO UPDATE SET project_id=excluded.project_id,watch_id=excluded.watch_id`,
    ).run(projectId(dir), watchId ?? null)
    db.exec(
      'DELETE FROM codex_sessions WHERE id NOT IN (SELECT id FROM codex_sessions ORDER BY id DESC LIMIT 200)',
    )
  }

  function importLegacy(dataDir) {
    if (select.get()) return
    const file = path.join(dataDir, 'codex-studio.json')
    const saved = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}
    if (
      !saved ||
      typeof saved !== 'object' ||
      Array.isArray(saved) ||
      (saved.threads !== undefined &&
        (!saved.threads || typeof saved.threads !== 'object' || Array.isArray(saved.threads)))
    )
      throw Error('旧会话配置格式错误')
    transaction(db, () => {
      const entries = Object.entries(saved.threads ?? {}).slice(-200)
      for (const [id, meta] of entries) remember(id, meta)
      // Older versions had no watchId. An explicit null means the user left the thread.
      const previous =
        saved.dir &&
        entries
          .reverse()
          .find(
            ([, meta]) =>
              path.resolve(meta.dir).toLowerCase() === path.resolve(saved.dir).toLowerCase(),
          )?.[0]
      selectThread(saved.dir, saved.watchId === undefined ? previous || null : saved.watchId)
    })
  }

  return {
    importLegacy,
    load: () => select.get() ?? {},
    find(id) {
      const row = lookup.get(id)
      return row && { ...row, writable: row.writable === 1 }
    },
    save(dir, watchId, created) {
      transaction(db, () => {
        if (created) remember(watchId, { dir, slot: created.slot, writable: created.writable })
        selectThread(dir, watchId)
      })
    },
  }
}
module.exports = { sessionRepository }
