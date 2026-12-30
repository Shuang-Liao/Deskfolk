import type { panelTitles } from '../constants/studio'
import type { stages } from '../constants/demo'

export type Gesture = 'wave' | 'coffee' | 'report' | 'cheer'
export type Panel = keyof typeof panelTitles
export type ShowPanel = (panel?: Panel) => void
export type Notify = (message: string) => void

export interface DemoTask {
  phase: number
  title: string
  stage: (typeof stages)[number]
  round: number
  meeting: boolean
  latest: string
  log: string[]
}

export interface Workstation {
  name: string
  role: string
  status: string
}
