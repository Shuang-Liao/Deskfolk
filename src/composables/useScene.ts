import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { town } from './town'
import { OFFICE } from '../constants/studio'
import { createWorld } from '../scene/engine'
import { usePreferences } from './useStorage'
import { useLive } from './useLive'
import type { Person } from '../types/person'
import type { Gesture, DemoTask, Workstation, Notify } from '../types/studio'

interface SceneData {
  team: Person[]
  stations: Workstation[]
  demo: DemoTask
}

export function useScene(
  data: SceneData,
  open: (index: number) => void,
  notify: Notify,
  leave: () => void,
) {
  const desktop = !!window.studio?.workspace
  const { preferences, savePreference } = usePreferences(notify)
  const { live, screens, task } = useLive()
  const canvas = ref<HTMLCanvasElement>()
  const labels: HTMLElement[] = []
  const portrait = ref(false)
  const fp = ref(false)
  const tags = computed({
    get: () => preferences.tags ?? true,
    set: (value) => savePreference('tags', value),
  })
  const ready = ref(false)
  const error = ref('')
  const software = ref(false)
  const high = computed({
    get: () => preferences.high ?? !software.value,
    set: (value) => savePreference('high', value),
  })
  const locked = ref(false)
  const near = ref(-1)
  const hint = ref(-1)
  const title = computed(() =>
    live.value ? task.value?.title || '新建任务或查看会话' : data.demo.title,
  )
  const current = computed(() =>
    desktop
      ? data.stations.findIndex((s) => s.status === '工作中')
      : live.value
        ? (task.value?.slot ?? OFFICE)
        : data.demo.stage.owner,
  )
  let world: ReturnType<typeof createWorld> | undefined
  let syncTimer = 0
  let readyFrame = 0

  function mode(on: boolean) {
    hint.value = -1
    fp.value = on
    world?.mode(on)
  }
  function locate(index: number) {
    if (!fp.value) mode(true)
    world?.locate(index)
  }
  function pause(paused: boolean) {
    hint.value = -1
    world?.pause(paused)
  }
  function sync() {
    world?.update(
      data.team,
      data.stations.slice(0, data.team.length).map((s) => s.status),
      data.stations.map((station) => {
        if (station.work) {
          const w = station.work
          return w.done + '/' + w.total + ' · ' + w.title.replace(/\s+/g, ' ').slice(0, 18)
        }
        if (station.aiBusy) return 'AI 对话'
        if (station.status === '模拟协作') return town.project?.title || '模拟协作'
        return desktop ? '待命' : title.value
      }),
      data.demo.meeting,
      live.value && !desktop ? screens.value : undefined,
      data.demo.attendees,
      data.stations,
    )
  }

  watch(
    [
      () => data.team,
      () => data.stations,
      title,
      () => data.demo.meeting,
      screens,
      live,
      () => town.locale,
    ],
    () => {
      if (syncTimer) return
      syncTimer = window.setTimeout(() => {
        syncTimer = 0
        sync()
      }, 135)
    },
    { deep: true },
  )
  watch(
    () => town.owned.slice(),
    (ids) => world?.decorate(ids),
  )
  watch(high, (value) => world?.quality(value))

  const lockChanged = () => {
    locked.value = !!document.pointerLockElement
  }
  onMounted(async () => {
    document.addEventListener('pointerlockchange', lockChanged)
    await nextTick()
    if (!canvas.value) return
    try {
      world = createWorld(
        canvas.value,
        data.team,
        labels,
        (index) => (near.value = index),
        open,
        leave,
        desktop,
      )
      world.decorate(town.owned)
      software.value = world.software
      world.quality(high.value)
      sync()
      readyFrame = requestAnimationFrame(() => (ready.value = true))
    } catch (e) {
      console.error(e)
      error.value = '场景加载失败，请检查显卡驱动与 WebGL 2 支持。'
    }
  })
  onBeforeUnmount(() => {
    document.removeEventListener('pointerlockchange', lockChanged)
    clearTimeout(syncTimer)
    cancelAnimationFrame(readyFrame)
    world?.dispose()
  })

  return {
    canvas,
    labels,
    fp,
    tags,
    ready,
    error,
    software,
    high,
    locked,
    near,
    hint,
    title,
    current,
    mode,
    locate,
    pause,
    zoom: (delta: number) => world?.changeZoom(delta),
    overview: () => world?.overview(),
    focus: (index: number) => world?.focus(index),
    activity: (i: number, kind: number) => world?.activity(i, kind),
    portrait,
    react(index: number, action: Gesture | null) {
      portrait.value = !!action
      world?.react(index, action)
    },
    replace: (index: number, style: number) => world?.replace(index, style),
  }
}
