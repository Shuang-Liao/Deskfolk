<script setup lang="ts">
import { computed } from 'vue'
import { UsersRound, ChevronRight, ClipboardList } from 'lucide-vue-next'
import { issue, stages } from '../../constants/demo'
import { OFFICE, STAFF_COUNT } from '../../constants/studio'
import { useLive } from '../../composables/useLive'
import type { Panel, Workstation } from '../../types/studio'

const { live, connected, pending, task, screens, state } = useLive()

const props = defineProps<{
  fp: boolean
  stations: Workstation[]
  meeting: boolean
  phase: number
  title: string
}>()
const emit = defineEmits<{ show: [panel: Panel] }>()

const working = computed(() => props.stations.filter((s) => s.status === '工作中').length)
const summary = computed(() => {
  if (!live.value) return props.stations.filter((s) => s.status === '待命').length + ' 待命'
  if (!connected.value) return state.value.connection
  if (task.value?.childWarning) return '同步异常'
  if (!task.value) return pending.value ? '同步中' : '待选会话'
  const assigned = screens.value.slice(0, STAFF_COUNT).filter((s) => s.id).length
  if (assigned) return assigned + ' 有任务记录'
  return task.value.slot === OFFICE ? '主管席' : '等待分派'
})
</script>

<template>
  <button class="summary glass" @click="emit('show', 'staff')">
    <div class="summaryIcon"><UsersRound /></div>
    <span
      ><b
        >研发团队 ·
        {{
          live
            ? state.roles.filter((r) => r.ok).length + '/' + STAFF_COUNT + ' 已配置'
            : STAFF_COUNT + ' 人'
        }}</b
      ><small
        ><i /> {{ meeting ? '3 会议中' : working + ' 工作中' }}
        <template v-if="!live && !meeting && phase"
          ><span>·</span>
          {{ phase === 1 ? '1 待复核' : phase === 2 ? '1 已交付' : '2 已完成' }}</template
        >
        <span>·</span>
        {{ summary }}</small
      ></span
    ><ChevronRight />
  </button>
  <button class="mission glass" @click="emit('show', 'task')">
    <span class="missionIcon"><ClipboardList /></span
    ><span
      ><small
        >{{ live ? 'Codex 任务' : '任务中心' }}
        <em :class="{ completed: live && task?.status === '已完成' }">{{
          live ? (task?.status ?? state.connection) : stages[phase].label
        }}</em></small
      ><b class="missionText">{{ live ? title : issue }}</b></span
    ><ChevronRight />
  </button>
  <button v-if="live && task && !fp" class="realCaption glass" @click="emit('show', 'task')">
    <small
      >{{ task.slot === OFFICE ? '主管席' : stations[task.slot].name }} · {{ task.status }}　{{
        screens[task.slot].kind
      }}
      {{ screens[task.slot].time }}</small
    >
    <span>{{ screens[task.slot].output.slice(-86) || '等待 Codex 返回记录' }}</span>
  </button>
</template>
