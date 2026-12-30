import type { TownState } from '../utils/town'
import type { Person } from './person'

export type PreferenceKey = 'live' | 'tags' | 'high'
export type Preferences = Partial<Record<PreferenceKey, boolean>>
export type Employee = Person & { id: number }

export interface StorageSeed {
  team: Person[]
  progress?: TownState
  preferences: Preferences
}

export interface StorageSnapshot {
  // Ordered by workstation. An employee's id stays independent of their slot.
  employees: Employee[]
  progress: TownState | null
  preferences: Preferences
}

export interface StorageAdapter {
  load(): Promise<StorageSnapshot | null>
  initialize(seed: StorageSeed): Promise<StorageSnapshot>
  updateEmployee(id: number, person: Person): Promise<void>
  saveTown(progress: TownState): Promise<void>
  setPreference(key: PreferenceKey, value: boolean): Promise<void>
}
