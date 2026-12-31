<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, computed, watch } from 'vue'
import { createWorld } from '../scene/engine'
import { places } from '../constants/studio'
import { data, toast } from './state'
import { Focus, Minus, Plus, Footprints, Map as MapIcon, LocateFixed } from 'lucide-vue-next'
const props = defineProps<{ paused: boolean }>()
const emit = defineEmits<{ open: [index: number] }>()
const host = ref<HTMLDivElement>()
const near = ref(-1),
  first = ref(false),
  failed = ref(false)
let world: ReturnType<typeof createWorld> | undefined
const names = computed(() => [...data.staff.map((p) => p.name), ...places])
const working = computed(() =>
  data.staff.map((p) =>
    data.threads.some((t) => t.employee === p.id && data.busy.includes(t.id)) ? '工作中' : '待命',
  ),
)
function update() {
  world?.update(data.staff, working.value, 'AI 工作室', false)
}
function mode() {
  first.value = !first.value
  world?.mode(first.value)
}
function locate(i: number) {
  world?.locate(i)
}
function key(e: KeyboardEvent) {
  if (props.paused || e.repeat) return
  if (e.code === 'KeyF') mode()
  if (e.code === 'KeyE' && first.value && near.value >= 0) emit('open', near.value)
}
onMounted(() => {
  try {
    const root = host.value!
    world = createWorld(
      root.querySelector('canvas')!,
      data.staff,
      Array.from(root.querySelectorAll<HTMLElement>('.ws-label')),
      (i) => (near.value = i),
      (i) => emit('open', i),
      undefined,
      true,
    )
    world.pause(props.paused)
    update()
    window.addEventListener('keydown', key)
  } catch (e) {
    failed.value = true
    toast('3D 场景不可用，仍可从名册工作')
    console.error(e)
  }
})
watch(working, update)
watch(
  () => props.paused,
  (v) => world?.pause(v),
)
onBeforeUnmount(() => {
  window.removeEventListener('keydown', key)
  world?.dispose()
})
defineExpose({ locate })
</script>
<template>
  <div class="ws-office" ref="host" :class="{ fp: first }">
    <canvas></canvas>
    <div v-if="failed" class="ws-fallback">3D 场景不可用 · 请通过员工名册访问对话</div>
    <div v-show="!first && !failed" :class="{ 'ws-many': data.staff.length > 12 }">
      <button
        class="ws-label"
        :title="data.staff[i]?.role"
        v-for="(name, i) in names"
        :key="i"
        :class="{ place: i >= data.staff.length }"
        @click="emit('open', i)"
      >
        <i v-if="data.staff[i]" :class="{ on: working[i] === '工作中' }"></i>{{ name
        }}<small v-if="data.staff[i]">{{ data.staff[i].role }}</small>
      </button>
    </div>
    <div class="ws-camera" v-if="!failed">
      <template v-if="!first"
        ><button title="全景" @click="world?.overview()"><Focus /></button
        ><button title="缩小" @click="world?.changeZoom(-0.18)"><Minus /></button
        ><button title="放大" @click="world?.changeZoom(0.18)"><Plus /></button
      ></template>
      <span v-else>WASD 移动 · 拖动转向</span>
      <button @click="mode">
        <MapIcon v-if="first" /><Footprints v-else />{{ first ? '返回全景' : '进入办公室' }}
        <kbd>F</kbd>
      </button>
    </div>
    <button v-if="first && near >= 0" class="ws-near" @click="emit('open', near)">
      <LocateFixed />{{ names[near] }} · 按 E 互动
    </button>
  </div>
</template>
