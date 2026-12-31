import type { StorageAdapter } from '../../types/storage'
import { STAFF_COUNT } from '../../constants/studio'
import { isTeam } from '../../utils/team'
import { openIndexedDB } from './indexedDb'
import { readLegacySeed } from './legacy'

async function selectAdapter(): Promise<StorageAdapter> {
  if (window.studio?.storage) return window.studio.storage
  if (window.studio || location.protocol === 'file:') throw Error('桌面存储桥接不可用')
  return openIndexedDB()
}

export async function openStorage() {
  const adapter = await selectAdapter()
  if (window.studio?.workspace) {
    const snapshot = await adapter.load()
    if (!snapshot) throw Error('工作室存档读取失败')
    const progress = snapshot.progress
    if (
      progress &&
      (!Array.isArray(progress.people) ||
        progress.people.length !== STAFF_COUNT ||
        !Array.isArray(progress.paid))
    )
      throw Error('小镇存档格式无效')
    return { adapter, ...snapshot, preferences: { ...snapshot.preferences } }
  }
  const { employees, preferences, progress } =
    (await adapter.load()) ?? (await adapter.initialize(readLegacySeed()))
  if (
    !isTeam(employees) ||
    employees.some(({ id }) => !Number.isSafeInteger(id) || id <= 0) ||
    new Set(employees.map(({ id }) => id)).size !== employees.length ||
    Object.values(preferences).some((value) => typeof value !== 'boolean')
  ) {
    throw Error('本机数据格式无效')
  }
  // The desktop bridge can return frozen values. Keep mutable UI state on this side.
  return { adapter, employees, progress, preferences: { ...preferences } }
}
