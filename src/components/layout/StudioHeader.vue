<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import {
  Boxes,
  Footprints,
  HelpCircle,
  Settings2,
  Maximize,
  Minimize,
  Coins,
  Clock3,
} from 'lucide-vue-next'
import { town } from '../../composables/town'
import { useLive } from '../../composables/useLive'
import type { Panel } from '../../types/studio'

const { live, connected, state } = useLive()

defineProps<{ fp: boolean }>()
const emit = defineEmits<{
  mode: [firstPerson: boolean]
  show: [panel: Panel]
  notify: [text: string]
}>()

const full = ref(false)
const time = ref('')
let timer: number
const clock = () => {
  time.value = new Date().toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    emit('notify', '当前窗口无法切换全屏')
  }
}
const fullChanged = () => (full.value = !!document.fullscreenElement)
onMounted(() => {
  clock()
  timer = window.setInterval(clock, 10000)
  document.addEventListener('fullscreenchange', fullChanged)
})
onBeforeUnmount(() => {
  clearInterval(timer)
  document.removeEventListener('fullscreenchange', fullChanged)
})
</script>

<template>
  <header>
    <div class="brand">
      <div class="brandIcon"><i /><i /><i /></div>
      <div>
        <b>Desk<em>folk</em></b
        ><small>工位小镇</small>
      </div>
    </div>
    <button
      class="demo"
      :class="{ connected: live && connected }"
      title="打开 Codex 工作台"
      @click="live ? emit('show', 'task') : emit('show', 'prefs')"
    >
      <i />{{ live ? 'Codex · ' + state.connection : '模拟演示'
      }}<span class="buildTag">v0.3.0</span>
    </button>
    <div class="switch">
      <button :class="{ on: !fp }" @click="emit('mode', false)"><Boxes />微缩全景</button
      ><button :class="{ on: fp }" @click="emit('mode', true)"><Footprints />第一人称</button>
    </div>
    <div class="tools">
      <button class="townLink" aria-label="经营小镇" @click="emit('show', 'town')">
        <Coins />小镇 · {{ town.coins
        }}{{ town.event >= 0 || town.project?.stage === 3 ? ' •' : '' }}
      </button>
      <span class="time"><Clock3 />{{ time }}</span>
      <button title="操作指南" @click="emit('show', 'help')"><HelpCircle /></button
      ><button title="工作室设置" @click="emit('show', 'prefs')"><Settings2 /></button>
      <button title="全屏" @click="fullscreen">
        <component :is="full ? Minimize : Maximize" />
      </button>
    </div>
  </header>
</template>
<style scoped>
.townLink {
  color: #ffdb8d;
  background: #ffc85812;
  border: 1px solid #ffd56c44;
}
@media (max-width: 1200px) {
  .time {
    display: none;
  }
}
</style>
