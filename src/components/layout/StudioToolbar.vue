<script setup lang="ts">
import { tr } from '../../i18n'
import {
  ClipboardList,
  Coffee,
  Compass,
  DoorOpen,
  Monitor,
  Plus,
  Presentation,
  UsersRound,
} from 'lucide-vue-next'
import { useLive } from '../../composables/useLive'
import { MEETING_ROOM } from '../../constants/studio'
import type { Panel } from '../../types/studio'

const { live } = useLive()

defineProps<{ fp: boolean; locked: boolean; phase: number; meeting: boolean }>()
const emit = defineEmits<{
  show: [panel: Panel]
  locate: [index: number]
  toggleMeeting: []
  explore: []
}>()
</script>

<template>
  <nav class="glass" v-if="!fp">
    <button @click="emit('show', 'staff')"><UsersRound />{{ tr('员工') }} <kbd>Tab</kbd></button
    ><button @click="live ? emit('locate', MEETING_ROOM) : emit('show', 'meeting')">
      <Presentation />{{ tr(meeting ? '会议中' : '会议室') }}</button
    ><button @click="emit('show', 'cafe')"><Coffee />{{ tr('休息区') }}</button>
    <button v-if="live" class="mainBtn" @click="emit('show', 'task')">
      <Monitor />{{ tr('Codex 工作台') }}
    </button>
    <button v-else-if="meeting" class="mainBtn" @click="emit('toggleMeeting')">
      <DoorOpen />{{ tr('结束会议') }}
    </button>
    <button v-else class="mainBtn" @click="emit('show', 'task')">
      <component :is="phase ? ClipboardList : Plus" />{{
        tr(phase === 0 ? '发布任务' : phase === 3 ? '验收成果' : '查看任务')
      }}
    </button>
  </nav>
  <div v-else class="walk glass">
    <kbd>W A S D</kbd>{{ tr('移动') }} <kbd>Shift</kbd>{{ tr('加速') }}
    <span>{{ tr(locked ? '鼠标转向' : '单击场景控制视角') }}</span><kbd>E</kbd>{{ tr('互动') }}
    <kbd>Esc</kbd>{{ tr('解锁') }} <kbd>F</kbd>{{ tr('全景') }}
  </div>
  <button v-if="!fp" class="explore" @click="emit('explore')">
    <Compass />{{ tr('进入办公室') }} <kbd>F</kbd>
  </button>
</template>
