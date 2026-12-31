<script setup lang="ts">
import { tr } from '../../i18n'
import { onBeforeUnmount, onMounted, ref } from 'vue'
import {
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
import { town } from '../../composables/town'
import ThemePicker from './ThemePicker.vue'
import { useLive } from '../../composables/useLive'
import type { Panel } from '../../types/studio'

const desktop = !!window.studio?.workspace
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
  if (!desktop) {
    clock()
    timer = window.setInterval(clock, 10000)
  }
  document.addEventListener('fullscreenchange', fullChanged)
})
onBeforeUnmount(() => {
  clearInterval(timer)
  document.removeEventListener('fullscreenchange', fullChanged)
})
</script>

<template>
  <component :is="desktop ? 'div' : 'header'" :class="{ compact: desktop }">
    <div v-if="!desktop" class="brand">
      <div class="brandIcon"><i /><i /><i /></div>
      <div>
        <b>Desk<em>folk</em></b
        ><small>{{ tr('工位小镇') }}</small>
      </div>
    </div>
    <button
      v-if="!desktop"
      class="demo"
      :class="{ connected: live && connected }"
      :title="tr('打开 Codex 工作台')"
      @click="live ? emit('show', 'task') : emit('show', 'prefs')"
    >
      <i />{{ tr(live ? 'Codex · ' + state.connection : '模拟演示')
      }}<span class="buildTag">v0.3.0</span>
    </button>
    <div v-if="!desktop" class="switch">
      <button :class="{ on: !fp && !outside }" @click="emit('mode', false)">
        <Boxes />{{ tr('微缩全景') }}</button
      ><button :class="{ on: fp && !outside }" @click="emit('mode', true)">
        <Footprints />{{ tr('第一人称') }}</button
      ><button :class="{ on: outside }" @click="emit('village')">
        <Trees />{{ tr('溪桥街') }}
      </button>
    </div>
    <div class="tools">
      <ThemePicker v-if="!desktop" />
      <button v-else-if="outside" class="chosen" @click="emit('village')">
        <Trees />{{ tr('溪桥街') }}
      </button>
      <button
        class="townLink"
        :title="tr('经营小镇')"
        :aria-label="tr('经营小镇')"
        @click="emit('show', 'town')"
      >
        <Coins /><span v-if="!desktop">{{ tr('小镇 ·') }}</span> {{ town.coins
        }}{{
          town.event >= 0 || (town.project && town.project.stage === town.project.team.length)
            ? ' •'
            : ''
        }}
      </button>
      <span v-if="!desktop || remaining" class="time" :class="{ timing: remaining }"
        ><Clock3 />{{ tr(remaining || time) }}</span
      >
      <button :title="tr('操作指南')" @click="emit('show', 'help')"><HelpCircle /></button
      ><button :title="tr('工作室设置')" @click="emit('show', 'prefs')"><Settings2 /></button>
      <button :title="tr('全屏')" @click="fullscreen">
        <component :is="full ? Minimize : Maximize" />
      </button>
    </div>
  </component>
</template>
<style scoped>
.compact {
  border-left: 1px solid #bbdbf033;
  padding-left: 12px;
  margin-left: 12px;
}
.compact .tools {
  gap: 2px;
}
.compact .tools button {
  padding: 9px;
  height: 36px;
}
.compact .tools .townLink {
  color: #ffdb8d;
  border: none;
  background: none;
}
.compact .tools .townLink:hover {
  background: #ffda8d18;
}
.compact .time.timing {
  position: fixed;
  display: flex;
  top: 81px;
  left: 50%;
  transform: translateX(-50%);
  right: auto;
  color: #fff;
  background: #132534;
  border-radius: 12px;
  padding: 6px 12px;
  pointer-events: none;
}
@media (max-width: 1199px) {
  .compact {
    margin-left: 5px;
    padding-left: 5px;
  }
  .compact .tools button {
    padding: 6px;
  }
  .compact .tools button > svg {
    width: 16px;
  }
}
@media (max-width: 1430px) {
  .time:not(.timing) {
    display: none;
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
