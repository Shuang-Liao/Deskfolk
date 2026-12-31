<script setup lang="ts">
import { tr } from '../../i18n'
import { onBeforeUnmount, onMounted, ref } from 'vue'
import {
  MoonStar,
  Sun,
  Trees,
  Boxes,
  Footprints,
  HelpCircle,
  Settings2,
  Maximize,
  Minimize,
  Coins,
  Clock3,
} from 'lucide-vue-next'
import { current, chooseTheme, loading, nextTheme, themeName } from '../../composables/themes'
import { town } from '../../composables/town'
import { useLive } from '../../composables/useLive'
import type { Panel } from '../../types/studio'

const { live, connected, state } = useLive()

defineProps<{ fp: boolean; outside: boolean; remaining: string }>()
const emit = defineEmits<{
  village: []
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
        ><small>{{ tr('工位小镇') }}</small>
      </div>
    </div>
    <button
      class="demo"
      :class="{ connected: live && connected }"
      :title="tr('打开 Codex 工作台')"
      @click="live ? emit('show', 'task') : emit('show', 'prefs')"
    >
      <i />{{ tr(live ? 'Codex · ' + state.connection : '模拟演示')
      }}<span class="buildTag">v0.3.0</span>
    </button>
    <div class="switch">
      <button :class="{ on: !fp && !outside }" @click="emit('mode', false)">
        <Boxes />{{ tr('微缩全景') }}</button
      ><button :class="{ on: fp && !outside }" @click="emit('mode', true)">
        <Footprints />{{ tr('第一人称') }}</button
      ><button :class="{ on: outside }" @click="emit('village')">
        <Trees />{{ tr('溪桥街') }}
      </button>
    </div>
    <div class="tools">
      <button
        class="palette"
        :disabled="loading"
        :aria-label="(town.locale === 'en' ? 'Switch to ' : '切换至') + themeName(nextTheme)"
        :title="themeName(current) + ' → ' + themeName(nextTheme)"
        @click="chooseTheme(nextTheme.id)"
      >
        <MoonStar v-if="town.moonlight" /><Sun v-else />
        <span>{{ themeName(current) }}</span>
      </button>
      <button class="townLink" :aria-label="tr('经营小镇')" @click="emit('show', 'town')">
        <Coins />{{ tr('小镇 ·') }} {{ town.coins
        }}{{ town.event >= 0 || town.project?.stage === 3 ? ' •' : '' }}
      </button>
      <span class="time" :class="{ timing: remaining }"><Clock3 />{{ tr(remaining || time) }}</span>
      <button :title="tr('操作指南')" @click="emit('show', 'help')"><HelpCircle /></button
      ><button :title="tr('工作室设置')" @click="emit('show', 'prefs')"><Settings2 /></button>
      <button :title="tr('全屏')" @click="fullscreen">
        <component :is="full ? Minimize : Maximize" />
      </button>
    </div>
  </header>
</template>
<style scoped>
.palette {
  border: 2px solid var(--edge);
  color: #ffedbf;
  background: var(--forest);
  box-shadow: inset 0 1px #fff6;
  padding: 8px 10px;
  font-weight: bold;
}
.palette span {
  max-width: 100px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.palette:hover {
  filter: brightness(1.2);
}
@media (max-width: 1430px) {
  .time:not(.timing) {
    display: none;
  }
}
@media (max-width: 1290px) {
  .palette span {
    display: none;
  }
}
@media (max-width: 1200px) {
  .palette {
    padding: 7px;
  }
}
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
@media (max-width: 1120px) {
  .switch button {
    padding: 9px 6px;
    font-size: 13px;
  }
  .demo span {
    display: none;
  }
}
@media (max-width: 1430px) {
  .time.timing {
    display: flex;
    position: fixed;
    top: 78px;
    right: 12px;
    background: #432938;
    padding: 6px 8px;
    margin: 0;
    font-size: 12px;
    pointer-events: none;
  }
}
</style>
