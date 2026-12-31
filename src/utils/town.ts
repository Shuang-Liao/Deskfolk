import { createLife } from '../game/life'
import { STAFF_COUNT } from '../constants/studio'
import type { Gesture } from '../types/studio'

// Numbers refer exclusively to legacy/browser slots. Desktop keys never encode a desk position.
export type Member = number | `ai:${number}`
export type Project = { title: string; team: Member[]; stage: number; event: number }
export const createGrowth = () => ({
  xp: 0,
  skills: [] as number[],
  bond: { score: 0, day: '', done: [] as Gesture[] },
})
export type Growth = ReturnType<typeof createGrowth>

export const createTown = () => ({
  notes: [] as { text: string; done: boolean }[],
  life: createLife(),
  focusUntil: 0,
  moonlight: false,
  themeId: '',
  locale: 'zh-CN' as 'zh-CN' | 'en',
  catches: {} as Record<string, { count: number; best: number }>,
  discoveries: [] as string[],
  anglerBadge: false,
  crystalRod: false,
  coins: 30,
  demo: 0,
  real: 0,
  bugs: 0,
  streak: 0,
  best: 0,
  day: 0,
  owned: [] as number[],
  paid: [] as string[],
  people: Array.from({ length: STAFF_COUNT }, createGrowth),
  staffGrowth: {} as Record<string, Growth>,
  desktopTheme: 'studio' as 'studio' | 'town',
  legacyActivity: null as null | { event: number; project: Project | null },
  author: null as Member | null,
  event: -1,
  project: null as Project | null,
  log: [] as string[],
})

export type TownState = ReturnType<typeof createTown>
