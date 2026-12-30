import type { Employee, StorageAdapter, StorageSeed, StorageSnapshot } from '../../types/storage'
import { isTeam, isPerson } from '../../utils/team'

type Assignment = Employee & { slot: number }

function request<T>(operation: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    operation.onsuccess = () => resolve(operation.result)
    operation.onerror = () => reject(operation.error)
  })
}

export async function openIndexedDB(): Promise<StorageAdapter> {
  const opening = indexedDB.open('deskfolk', 1)
  opening.onupgradeneeded = () => {
    const db = opening.result
    const employees = db.createObjectStore('employees', { keyPath: 'id', autoIncrement: true })
    employees.createIndex('slot', 'slot', { unique: true })
    db.createObjectStore('town')
    db.createObjectStore('preferences', { keyPath: 'key' })
  }
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    opening.onsuccess = () => resolve(opening.result)
    opening.onerror = () => reject(opening.error)
    opening.onblocked = () => {
      opening.onsuccess = () => opening.result.close()
      reject(Error('请关闭其他工作室标签页后重试'))
    }
  })
  db.onversionchange = () => db.close()

  // A successful request can still be rolled back. Wait for the transaction to commit.
  async function run<T>(
    stores: string[],
    mode: IDBTransactionMode,
    operation: (tx: IDBTransaction) => Promise<T>,
  ) {
    const tx = db.transaction(stores, mode)
    const committed = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error ?? Error('本机存储事务已取消'))
    })
    try {
      const [result] = await Promise.all([operation(tx), committed])
      return result
    } catch (error) {
      if (!tx.error) {
        try {
          tx.abort()
        } catch {
          /* already finished */
        }
      }
      throw error
    }
  }

  async function snapshot(tx: IDBTransaction): Promise<StorageSnapshot | null> {
    const rows = request<Assignment[]>(tx.objectStore('employees').index('slot').getAll())
    const prefs = request(tx.objectStore('preferences').getAll())
    const [assignments, values, progress] = await Promise.all([
      rows,
      prefs,
      request(tx.objectStore('town').get(1)),
    ])
    if (!assignments.length && !values.length && !progress) return null
    const employees = assignments.map(({ slot, id, name, role, style }, index) => {
      if (slot !== index) throw Error('工位数据不完整')
      return { id, name, role, style }
    })
    return {
      employees,
      progress: progress ?? null,
      preferences: Object.fromEntries(values.map(({ key, value }) => [key, value])),
    }
  }

  const stores = ['employees', 'preferences', 'town']
  return {
    load: () => run(stores, 'readonly', snapshot),
    initialize: (seed: StorageSeed) =>
      run(stores, 'readwrite', async (tx) => {
        // Another tab may have finished importing while we read the legacy keys.
        const existing = await snapshot(tx)
        if (existing) return existing
        if (!isTeam(seed.team)) throw Error('员工资料无效')
        for (const [slot, { name, role, style }] of seed.team.entries()) {
          tx.objectStore('employees').add({ slot, name, role, style })
        }
        for (const [key, value] of Object.entries(seed.preferences)) {
          checkPreference(key, value)
          tx.objectStore('preferences').add({ key, value })
        }
        if (seed.progress) tx.objectStore('town').add(seed.progress, 1)
        const result = await snapshot(tx)
        if (!result) throw Error('员工初始化失败')
        return result
      }),
    updateEmployee: (id, person) =>
      run(['employees'], 'readwrite', async (tx) => {
        if (!Number.isSafeInteger(id) || id <= 0 || !isPerson(person)) throw Error('员工资料无效')
        const employees = tx.objectStore('employees')
        const current: Assignment | undefined = await request(employees.get(id))
        if (!current) throw Error('员工不存在')
        const { name, role, style } = person
        await request(
          employees.put({ id, slot: current.slot, name: name.trim(), role: role.trim(), style }),
        )
      }),
    saveTown: (progress) =>
      run(['town'], 'readwrite', async (tx) => {
        await request(tx.objectStore('town').put(progress, 1))
      }),
    setPreference: (key, value) =>
      run(['preferences'], 'readwrite', async (tx) => {
        checkPreference(key, value)
        await request(tx.objectStore('preferences').put({ key, value }))
      }),
  }
}

function checkPreference(key: string, value: unknown) {
  if (!['live', 'tags', 'high'].includes(key) || typeof value !== 'boolean')
    throw Error('偏好设置无效')
}
