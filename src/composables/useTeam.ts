import { ref } from 'vue'
import type { Person } from '../types/person'
import { defaults, isTeam } from '../utils/team'

const storageKey = 'deskfolk-team'

function loadTeam(): Person[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    if (isTeam(data)) return data
  } catch {
    // Storage may be disabled or contain an older format.
  }
  return defaults()
}

export function useTeam() {
  const team = ref(loadTeam())

  function saveMember(index: number, draft: Person) {
    const name = draft.name.trim()
    const role = draft.role.trim()
    if (!name || !role) return
    const styleChanged = team.value[index].style !== draft.style
    team.value[index] = { ...draft, name, role }
    try {
      localStorage.setItem(storageKey, JSON.stringify(team.value))
      return { styleChanged, persisted: true }
    } catch {
      return { styleChanged, persisted: false }
    }
  }

  return { team, saveMember }
}
