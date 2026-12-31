const { transaction } = require('../database/migrate.cjs')
const count = 12

function checkPerson(person) {
  if (
    !person ||
    typeof person.name !== 'string' ||
    !person.name.trim() ||
    person.name.length > 6 ||
    typeof person.role !== 'string' ||
    !person.role.trim() ||
    person.role.length > 10 ||
    !Number.isInteger(person.style) ||
    person.style < 0 ||
    person.style >= count
  )
    throw Error('员工资料无效')
}

function employeeRepository(db) {
  const list = db.prepare(`SELECT e.id, e.name, e.role, e.style FROM workstations w
    JOIN employees e ON e.id=w.employee_id ORDER BY w.slot`)
  const preferences = db.prepare('SELECT key,value FROM preferences')
  const progress = db.prepare('SELECT data FROM town_progress WHERE id=1')
  function saveTown(value) {
    if (
      !Array.isArray(value?.people) ||
      value.people.length !== count ||
      !Array.isArray(value.paid)
    )
      throw Error('小镇资料无效')
    db.prepare(
      'INSERT INTO town_progress(id,data) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',
    ).run(JSON.stringify(value))
  }
  function setPreference(key, value) {
    if (!['live', 'tags', 'high'].includes(key) || typeof value !== 'boolean')
      throw Error('偏好设置无效')
    db.prepare(
      'INSERT INTO preferences(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
    ).run(key, Number(value))
  }
  function load() {
    const employees = list.all()
    if (!employees.length) return null
    if (employees.length !== count) throw Error('工位数据不完整')
    return { ...loadDesktop(), employees }
  }
  // Desktop staff come from staff_profiles, independently of the old demo desks.
  function loadDesktop() {
    return {
      employees: [],
      progress: JSON.parse(progress.get()?.data ?? 'null'),
      preferences: Object.fromEntries(preferences.all().map(({ key, value }) => [key, !!value])),
    }
  }
  function initialize(seed) {
    return transaction(db, () => {
      const existing = load()
      if (existing) return existing
      if (!Array.isArray(seed?.team) || seed.team.length !== count) throw Error('员工人数无效')
      const insert = db.prepare('INSERT INTO employees(name,role,style) VALUES(?,?,?)')
      const assign = db.prepare('INSERT INTO workstations(slot,employee_id) VALUES(?,?)')
      for (const [slot, person] of seed.team.entries()) {
        checkPerson(person)
        const result = insert.run(person.name, person.role, person.style)
        assign.run(slot, result.lastInsertRowid)
      }
      if (seed.progress) saveTown(seed.progress)
      for (const [key, value] of Object.entries(seed.preferences)) setPreference(key, value)
      return load()
    })
  }
  function updateEmployee(id, person) {
    if (!Number.isSafeInteger(id) || id <= 0) throw Error('员工 ID 无效')
    checkPerson(person)
    const result = db
      .prepare('UPDATE employees SET name=?,role=?,style=? WHERE id=?')
      .run(person.name.trim(), person.role.trim(), person.style, id)
    if (result.changes !== 1) throw Error('员工不存在')
  }
  return { load, loadDesktop, initialize, updateEmployee, setPreference, saveTown }
}
module.exports = { employeeRepository }
