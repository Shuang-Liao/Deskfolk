import type { panelTitles } from '../constants/studio'
import type { stages } from '../constants/demo'

export type Gesture = 'wave' | 'coffee' | 'report' | 'cheer'
export type Panel = keyof typeof panelTitles
export type ShowPanel = (panel?: Panel) => void
export type Notify = (message: string) => void

export interface DemoTask {
  frontend: number
  tester: number
  attendees: number[]
  phase: number
  title: string
  stage: Omit<(typeof stages)[number], 'owner'> & { owner: number }
  round: number
  meeting: boolean
  latest: string
  log: string[]
}

export interface Workstation {
  name: string
  role: string
  status: string
  aiBusy?: boolean
  work?: {
    taskId: string
    title: string
    detail: string
    step?: string
    upstream?: number[]
    job?: string
    done: number
    total: number
  }
}
