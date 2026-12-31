<script setup lang="ts">
import { tr } from '../../i18n'
import {
  ClipboardList,
  Coffee,
  Compass,
  Footprints,
  Trees,
  Boxes,
  DoorOpen,
  Monitor,
  Plus,
  Presentation,
  UsersRound,
} from 'lucide-vue-next'
import { useLive } from '../../composables/useLive'
import type { Panel } from '../../types/studio'

const desktop = !!window.studio?.workspace
const { live } = useLive()

defineProps<{ count: number; fp: boolean; locked: boolean; phase: number; meeting: boolean }>()
const emit = defineEmits<{
  show: [panel: Panel]
  locate: [index: number]
  toggleMeeting: []
  explore: []
  village: []
  overview: []
}>()
</script>

<template>
  <nav class="glass" v-if="!fp">
    <template v-if="desktop">
      <button @click="emit('explore')" :title="tr('第一人称') + ' (F)'">
        <Footprints />{{ tr('第一人称') }}
      </button>
      <button @click="emit('village')"><Trees />{{ tr('溪桥街') }}</button>
      <span class="divider"></span>
    </template>
    <button v-if="!desktop || count" @click="emit('show', 'staff')">
      <UsersRound />{{ tr('员工') }} <kbd>Tab</kbd></button
    ><button
      v-if="!desktop || count || live"
      @click="live ? emit('locate', count + 1) : emit('show', 'meeting')"
    >
      <Presentation />{{ tr(meeting ? '会议中' : '会议室') }}</button
    ><button @click="emit('show', 'cafe')"><Coffee />{{ tr('休息区') }}</button>
    <button v-if="desktop" class="mainBtn" @click="emit('show', 'task')">
      <ClipboardList />任务中心
    </button>
    <button v-else-if="live" class="mainBtn" @click="emit('show', 'task')">
      <Monitor />{{ tr('Codex 工作台') }}
    </button>
    <button v-else-if="meeting" class="mainBtn" @click="emit('toggleMeeting')">
      <DoorOpen />{{ tr('结束会议') }}
    </button>
    <button v-else-if="!desktop || count" class="mainBtn" @click="emit('show', 'task')">
      <component :is="phase ? ClipboardList : Plus" />{{
        tr(phase === 0 ? '发布任务' : phase === 3 ? '验收成果' : '查看任务')
      }}
    </button>
  </nav>
  <div v-else class="walk glass">
    <template v-if="desktop">
      <button @click="emit('overview')"><Boxes />{{ tr('微缩全景') }}</button>
      <button @click="emit('village')"><Trees />{{ tr('溪桥街') }}</button>
      <span class="divider"></span>
    </template>
    <kbd>W A S D</kbd>{{ tr('移动') }} <kbd>Shift</kbd>{{ tr('加速') }}
    <span>{{ tr(locked ? '鼠标转向' : '单击场景控制视角') }}</span><kbd>E</kbd>{{ tr('互动') }}
    <kbd>Esc</kbd>{{ tr('解锁') }} <kbd>F</kbd>{{ tr('全景') }}
  </div>
  <button v-if="!fp && !desktop" class="explore" @click="emit('explore')">
    <Compass />{{ tr('进入办公室') }} <kbd>F</kbd>
  </button>
</template>

<style scoped>
.walk button {
  pointer-events: auto;
}
.divider {
  width: 1px;
  height: 20px;
  background: currentColor;
  opacity: 0.22;
  margin: 0 5px;
}
@media (max-width: 1200px) {
  nav button {
    padding-inline: 10px;
  }
  .walk button {
    padding: 5px;
  }
}
</style>
