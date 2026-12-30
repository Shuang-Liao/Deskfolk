import { roster } from '../constants/people'
import type { Person } from '../types/person'
import { STAFF_COUNT, places } from '../constants/studio'
import type { DemoTask, Workstation } from '../types/studio'
import type { Screen } from '../types/live'
import { demoStatus } from './demo'

export const defaults = (): Person[] => roster.map(([name, role], style) => ({ name, role, style }))

export function isPerson(value: unknown): value is Person {
  if (!value || typeof value !== 'object') return false
  const person = value as Partial<Person>
  return (
    typeof person.style === 'number' &&
    Number.isInteger(person.style) &&
    !!roster[person.style] &&
    typeof person.name === 'string' &&
    !!person.name.trim() &&
    person.name.length <= 6 &&
    typeof person.role === 'string' &&
    !!person.role.trim() &&
    person.role.length <= 10
  )
}

export function isTeam(value: unknown): value is Person[] {
  return Array.isArray(value) && value.length === STAFF_COUNT && value.every(isPerson)
}

export function getStations(team: Person[], demo: DemoTask, screens?: Screen[]): Workstation[] {
  const staff = team.map((person, index) => ({
    name: person.name,
    role: screens ? roster[index][1] : person.role,
    status: screens ? screens[index].status : demoStatus(index, demo.phase, demo.meeting),
  }))
  return [...staff, ...places.map((name) => ({ name, role: name, status: '' }))]
}
