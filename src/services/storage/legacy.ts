import type { StorageSeed } from '../../types/storage'
import { defaults, isTeam } from '../../utils/team'

import { createTown } from '../../utils/town'

function legacyTown() {
  const raw = localStorage.getItem('deskfolk-town-v1')
  const template = createTown()
  const town = raw ? JSON.parse(raw) : template
  if (
    !Array.isArray(town?.people) ||
    town.people.length !== template.people.length ||
    !Array.isArray(town.paid)
  ) {
    throw Error('旧小镇资料格式无效，请检查 deskfolk-town-v1')
  }
  for (const [slot, person] of template.people.entries()) {
    const key = 'studio-bond-v1-' + slot
    const bond = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (
      bond &&
      (!Number.isSafeInteger(bond.score) ||
        bond.score < 0 ||
        !Array.isArray(bond.done) ||
        typeof bond.day !== 'string')
    ) {
      throw Error('旧默契资料格式无效，请检查 ' + key)
    }
    town.people[slot].bond = bond ?? person.bond
  }
  return town
}

// Only called for an empty database. Leave the original keys intact for rollback.
export function readLegacySeed(): StorageSeed {
  const raw = localStorage.getItem('deskfolk-team') ?? localStorage.getItem('phm-team')
  let team: unknown
  try {
    team = raw === null ? defaults() : JSON.parse(raw)
  } catch {
    throw Error('无法解析旧员工资料，请检查 deskfolk-team 或 phm-team')
  }
  if (!isTeam(team)) throw Error('旧员工资料格式无效，请检查 deskfolk-team 或 phm-team')
  return {
    team,
    progress: legacyTown(),
    preferences: { live: localStorage.getItem('studio-live') === '1' },
  }
}
