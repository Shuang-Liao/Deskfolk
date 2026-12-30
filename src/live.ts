import { computed, ref, shallowRef } from 'vue'
type Entry = { kind: string; id: string; text: string; at: number }
interface Stream {
  agent?: string
  id: string
  slot: number
  status: string
  model: string
  feed: Entry[]
  tokens: number
  title: string
}
interface Task extends Stream {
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
interface State {
  dir: string
  connection: string
  terminal?: string
  account: string
  error: string
  roles: { key: string; ok: boolean; readOnly: boolean }[]
  sessions: { id: string; title: string; updated: number; owned: boolean }[]
  task: Task | null
}
declare global {
  interface Window {
    studio?: {
      run: (op: string, args: unknown) => Promise<State>
      listen: (publish: (s: State) => void) => () => void
    }
  }
}
export const live = ref(!!window.studio && localStorage.getItem('studio-live') === '1')
export const state = shallowRef<State>({
  dir: '',
  connection: '未连接',
  account: '',
  roles: [],
  sessions: [],
  task: null,
  error: '',
})
export const task = computed(() => state.value.task)
export const connected = computed(() => state.value.connection === '已连接')
export const busy = computed(
  () =>
    !!task.value?.owned &&
    ['启动中', '工作中', '待授权', '中断中', '状态待核实'].includes(task.value.status),
)
export const pending = ref(false)
export const slot = ref(12),
  writable = ref(false),
  text = ref(''),
  tab = ref<'new' | 'history' | 'current'>('new'),
  child = ref('')
export const published = computed(() => task.value?.child[child.value] || task.value)
export function clockAt(at: number) {
  return at ? new Date(at).toLocaleTimeString('zh-CN', { hour12: false }) : ''
}
export const screens = computed(() =>
  Array.from({ length: 13 }, (_, i) => {
    const t = task.value
    const stream =
      t?.slot === i
        ? t
        : Object.values(t?.child || {})
            .filter((c) => c.slot === i)
            .at(-1)
    const last =
      stream?.status === '已中断'
        ? stream.feed.filter((e) => ['Codex', '历史回复', '失败', '错误'].includes(e.kind)).at(-1) ||
          stream.feed.at(-1)
        : stream?.feed.filter((e) => e.kind !== '我').at(-1)
    const profile = state.value.roles[i]
    const idle = !connected.value
      ? state.value.connection
      : !state.value.dir
        ? '请选择项目'
        : i < 12 && !profile?.ok
          ? '岗位未配置'
          : t?.childWarning
            ? '同步异常'
            : t?.status === '等待记录'
              ? '同步中'
              : t
                ? '待命'
                : '待选择会话'
    return {
      status: stream?.status || idle,
      roleKey: profile?.ok ? profile.key : '',
      emptyHint:
        connected.value && state.value.dir && (i === 12 || profile?.ok)
          ? t?.childWarning || (t ? '本会话暂无该岗位任务' : '按 T 选择会话或派发任务')
          : '',
      output: last?.text || '',
      kind: last?.kind || '',
      time: clockAt(last?.at || 0),
      id: stream?.id || '',
      title: stream?.title || '',
    }
  }),
)
export type Screen = (typeof screens.value)[number]
export function selectSlot(i: number) {
  const t = task.value
  child.value = ''
  if (t && i !== 12 && t.slot !== i) child.value = screens.value[i]?.id || ''
  tab.value = t && (i === 12 || i === t.slot || child.value || busy.value) ? 'current' : 'new'
  if (tab.value === 'new' && slot.value !== i) {
    text.value = ''
    slot.value = i
    writable.value = false
  }
}
export async function run(op: string, args: unknown = {}) {
  if (!window.studio || pending.value) return false
  pending.value = true
  try {
    state.value = await window.studio.run(op, args)
    if (state.value.error) return false
    if (['start', 'open'].includes(op)) {
      tab.value = 'current'
      child.value = ''
      text.value = ''
      writable.value = false
    }
    if (['leave', 'choose', 'connect'].includes(op)) {
      tab.value = 'new'
      child.value = ''
      writable.value = false
      text.value = ''
    }
    return true
  } catch (e) {
    state.value = { ...state.value, error: String(e) }
    return false
  } finally {
    pending.value = false
  }
}
export function initLive() {
  const off = window.studio?.listen((s) => (state.value = s))
  if (window.studio)
    run('state').then(() => {
      if (!connected.value) run('connect')
    })
  return off
}
