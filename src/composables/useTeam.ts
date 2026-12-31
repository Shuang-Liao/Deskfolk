import { data } from '../workspace/state'
import { computed, ref } from 'vue'
import type { Person } from '../types/person'
import { useStorage } from './useStorage'

export function useTeam() {
  const { employees, adapter } = useStorage()
  const team = ref<Person[]>(employees.map(({ name, role, style }) => ({ name, role, style })))
  const saving = ref(false)

  async function saveMember(index: number, draft: Person) {
    const person = { name: draft.name.trim(), role: draft.role.trim(), style: draft.style }
    if (saving.value || !person.name || !person.role) return
    const styleChanged = team.value[index].style !== person.style
    team.value[index] = person
    saving.value = true
    try {
      await adapter.updateEmployee(employees[index].id, person)
      return { styleChanged, persisted: true }
    } catch {
      return { styleChanged, persisted: false }
    } finally {
      saving.value = false
    }
  }

  const roster = computed<Person[]>(() =>
    window.studio?.workspace
      ? data.staff.map(({ id, name, role, style }) => ({ id, name, role, style }))
      : team.value,
  )
  return { team: roster, saving, saveMember }
}
