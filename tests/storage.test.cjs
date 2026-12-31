const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { randomUUID } = require('node:crypto')
const { openDatabase } = require('../electron/database/index.cjs')

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deskfolk-storage-'))
  const legacy = path.join(dir, 'codex-studio.json')
  let database
  t.after(() => {
    database?.close()
    fs.rmSync(dir, { recursive: true, force: true })
  })
  function open() {
    database?.close()
    database = undefined
    database = openDatabase(dir)
    return database
  }
  return { open, dir, legacy }
}

const team = Array.from({ length: 12 }, (_, style) => ({
  name: '员工' + style,
  role: '测试',
  style,
}))
const seed = { team, preferences: { live: true } }
test('Desktop saves town preferences without creating any demo desks', (t) => {
  const { open } = fixture(t)
  const { storage } = open()
  assert.deepEqual(storage.loadDesktop().employees, [])
  assert.equal(storage.loadDesktop().progress, null)
  const progress = {
    desktopTheme: 'town',
    themeId: 'harbor',
    people: Array(12).fill({ xp: 0 }),
    paid: [],
  }
  storage.saveTown(progress)
  const db = open()
  assert.deepEqual(db.storage.loadDesktop().progress, progress)
  assert.equal(db.storage.load(), null)
  assert.equal(db.db.prepare('SELECT COUNT(*) AS n FROM staff_profiles').get().n, 0)
  db.storage.initialize(seed)
  assert.equal(db.storage.load().employees.length, 12)
  assert.deepEqual(db.storage.loadDesktop().employees, [])
  assert.deepEqual(db.storage.loadDesktop().progress, progress)
})

test('SQLite initializes once and keeps employee identities, slots and preferences after restart', (t) => {
  const { open } = fixture(t)
  const { storage } = open()
  assert.equal(storage.load(), null)
  const original = storage.initialize(seed)
  const edited = { ...team[4], name: '小林', style: 0 }
  storage.updateEmployee(original.employees[4].id, edited)
  storage.setPreference('tags', false)
  const restored = open().storage.initialize(seed)
  assert.deepEqual(restored.preferences, { live: true, tags: false })
  assert.deepEqual(
    restored.employees.map(({ id }) => id),
    original.employees.map(({ id }) => id),
  )
  assert.deepEqual(
    restored.employees.map(({ name, role, style }) => ({ name, role, style })),
    team.with(4, edited),
  )
})

test('SQLite rolls back invalid seeds and rejects unknown preferences and employees', (t) => {
  const { storage } = fixture(t).open()
  assert.throws(
    () => storage.initialize({ ...seed, team: team.with(9, { ...team[9], style: 12 }) }),
    /员工/,
  )
  assert.throws(() => storage.initialize({ team, preferences: { live: 1 } }), /偏好/)
  assert.equal(storage.load(), null)
  const first = storage.initialize(seed)
  assert.equal(first.employees[0].id, 1)
  assert.throws(() => storage.updateEmployee(999, team[0]), /不存在/)
  assert.throws(() => storage.setPreference('writable', true), /偏好/)
  assert.deepEqual(storage.load(), first)
})

test('Legacy JSON imports once, external watches never grant ownership and leaving persists', (t) => {
  const { dir, legacy, open } = fixture(t)
  const owned = randomUUID(),
    external = randomUUID()
  const json = JSON.stringify({ dir, threads: { [owned]: { dir, slot: 2, writable: true } } })
  fs.writeFileSync(legacy, json)
  const { sessions } = open()
  assert.equal(sessions.load().watchId, owned)
  assert.deepEqual(sessions.find(owned), { dir, slot: 2, writable: true })
  assert.equal(fs.readFileSync(legacy, 'utf8'), json)
  sessions.save(dir, external)
  const restarted = open().sessions
  assert.equal(restarted.load().watchId, external)
  assert.equal(restarted.find(external), undefined)
  const created = randomUUID()
  restarted.save(dir, created, { slot: 12, writable: false })
  restarted.save(dir, null)
  const final = open().sessions
  assert.deepEqual(final.find(created), { dir, slot: 12, writable: false })
  assert.equal(final.load().watchId, null)
})

test('A failed legacy import is retryable and explicit null watchId stays empty', (t) => {
  const { dir, legacy, open } = fixture(t)
  const id = randomUUID()
  const saved = {
    dir,
    watchId: null,
    threads: { [id]: { dir, slot: 1 }, invalid: { dir, slot: 5 } },
  }
  fs.writeFileSync(legacy, JSON.stringify(saved))
  assert.throws(open, /会话关联/)
  delete saved.threads.invalid
  fs.writeFileSync(legacy, JSON.stringify(saved))
  const { sessions } = open()
  assert.equal(sessions.load().watchId, null)
  assert.equal(sessions.find(id).writable, false)
})
