import { computed, ref } from 'vue'
import { catchFish, type Landmark } from '../scene/wilds'
import { town, record } from './town'

export function useFishing() {
  const phase = ref<'idle' | 'waiting' | 'bite' | 'result'>('idle')
  const dock = ref<Landmark>()
  const marker = ref(0)
  const width = computed(() => (town.crystalRod ? 46 : 32))
  const center = ref(50)
  const inZone = computed(() => Math.abs(marker.value - center.value) <= width.value / 2)
  const result = ref('')
  const caught = ref<ReturnType<typeof catchFish>>()
  let elapsed = 0,
    wait = 0

  function cast(place: Landmark) {
    dock.value = place
    phase.value = 'waiting'
    elapsed = 0
    wait = 1.2 + Math.random() * 1.6
    marker.value = 0
    center.value = 36 + Math.random() * 28
    caught.value = undefined
    result.value = ''
  }
  function finish(line: string) {
    phase.value = 'result'
    result.value = line
  }
  function tick(dt: number) {
    if (phase.value === 'waiting') {
      elapsed += dt
      if (elapsed >= wait) {
        phase.value = 'bite'
        elapsed = 0
      }
    } else if (phase.value === 'bite') {
      elapsed += dt
      marker.value = 100 - Math.abs(100 - ((elapsed * 85) % 200))
      if (elapsed > 6) finish('鱼儿游走了。下次看到浮漂下沉就准备收竿！')
    }
  }
  function reel() {
    if (!dock.value) return
    if (phase.value === 'result') return cast(dock.value)
    if (phase.value !== 'bite') return
    if (!inZone.value) return finish('鱼儿脱钩了。等指针进入绿色区域再收竿。')
    const fish = catchFish(dock.value.id)
    const size = Math.round(fish.size * (0.7 + Math.random() * 0.65))
    const prev = town.catches[fish.id]
    town.catches[fish.id] = { count: (prev?.count || 0) + 1, best: Math.max(prev?.best || 0, size) }
    town.coins += fish.coins
    town.life.items.fish++
    caught.value = fish
    const line = fish.name + ' · ' + size + ' 厘米  +' + fish.coins + ' 金币'
    finish((!prev ? '首次发现！' : size > prev.best ? '新纪录！' : '') + line)
    record(dock.value.name + '钓获 ' + line)
  }
  function stopFishing() {
    phase.value = 'idle'
    dock.value = undefined
  }
  return {
    phase,
    dock,
    marker,
    width,
    center,
    inZone,
    result,
    caught,
    cast,
    tick,
    reel,
    stopFishing,
  }
}
