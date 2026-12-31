import type { StorageAdapter } from './storage'

type Entry = { kind: string; id: string; text: string; at: number }
export interface Stream {
  agent?: string
  id: string
  slot: number
  status: string
  model: string
  feed: Entry[]
  tokens: number
  title: string
}
export interface Task extends Stream {
  writable: boolean
  owned: boolean
  resumable?: boolean
  turn: string
  child: Record<string, Stream>
  queued: number
  sourceDir?: string
  synced?: number
  childWarning?: string
}
export interface LiveState {
  dir: string
  connection: string
  terminal?: string
  account: string
  error: string
  roles: { key: string; ok: boolean; readOnly: boolean }[]
  sessions: { id: string; title: string; updated: number; owned: boolean }[]
  task: Task | null
}
export interface Screen {
  status: string
  roleKey: string
  emptyHint: string
  output: string
  kind: string
  time: string
  id: string
  title: string
}

export interface CodexBridge {
  workspace?: {
    call: (op: string, data?: unknown) => Promise<{ value?: unknown; error?: string }>
    subscribe: (
      fn: (event: {
        id: number
        answer?: string
        run?: import('../workspace/state').ToolRun
        reply: number
        progress?: string
        started?: boolean
        team?: boolean
        toolPrompt?: boolean
        openTasks?: boolean
        finished?: boolean
      }) => void,
    ) => () => void
  }
  themes?: {
    list(): Promise<{ id: string; manifest: unknown }[]>
    images(
      id: string,
    ): Promise<
      Partial<
        Record<
          'street' | 'lake' | 'ridge' | 'grove' | 'rooms' | 'cabin' | 'harvest' | 'player',
          Uint8Array
        >
      >
    >
    create(base: string, player: Uint8Array): Promise<string>
    open(): Promise<string>
  }
  storage: StorageAdapter
  run: (op: string, args: unknown) => Promise<LiveState>
  listen: (publish: (state: LiveState) => void) => () => void
}

declare global {
  interface Window {
    studio?: CodexBridge
  }
}
