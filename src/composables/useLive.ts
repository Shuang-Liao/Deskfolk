import { computed, ref, shallowRef } from 'vue'
import { OFFICE } from '../constants/studio'
import { hasCodexBridge, runCommand, subscribeToStudio } from '../services/codex'
import type { LiveState } from '../types/live'
import { buildScreens } from '../utils/live'

// All panels share one desktop session. Only useStudioMode owns its subscription.
const live = ref(hasCodexBridge() && localStorage.getItem('studio-live') === '1')
const state = shallowRef<LiveState>({
  dir: '',
  connection: '未连接',
  account: '',
  roles: [],
  sessions: [],
  task: null,
  error: '',
})
const task = computed(() => state.value.task)
const connected = computed(() => state.value.connection === '已连接')
const busy = computed(
  () =>
    !!task.value?.owned &&
    ['启动中', '工作中', '待授权', '中断中', '状态待核实'].includes(task.value.status),
)
const pending = ref(false)
const slot = ref(OFFICE),
  writable = ref(false),
  text = ref(''),
  tab = ref<'new' | 'history' | 'current'>('new'),
  child = ref('')
const published = computed(() => task.value?.child[child.value] || task.value)
const screens = computed(() => buildScreens(state.value))

function selectSlot(i: number) {
  const t = task.value
  child.value = ''
  if (t && i !== OFFICE && t.slot !== i) child.value = screens.value[i]?.id || ''
  tab.value = t && (i === OFFICE || i === t.slot || child.value || busy.value) ? 'current' : 'new'
  if (tab.value === 'new' && slot.value !== i) {
    text.value = ''
    slot.value = i
    writable.value = false
  }
}
async function run(op: string, args: unknown = {}) {
  if (!hasCodexBridge() || pending.value) return false
  pending.value = true
  try {
    state.value = await runCommand(op, args)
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
function initLive() {
  const off = subscribeToStudio((s) => (state.value = s))
  if (hasCodexBridge())
    run('state').then(() => {
      if (!connected.value) run('connect')
    })
  return off
}

export function useLive() {
  return {
    live,
    state,
    task,
    connected,
    busy,
    pending,
    slot,
    writable,
    text,
    tab,
    child,
    published,
    screens,
    selectSlot,
    run,
    initLive,
  }
}
