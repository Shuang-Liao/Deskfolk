<script setup lang="ts">
import { watch } from 'vue'
import { tr } from '../../i18n'
import { BriefcaseBusiness, Presentation, Coffee } from 'lucide-vue-next'
import { useScene } from '../../composables/useScene'
import { useKeyboard } from '../../composables/useKeyboard'
import { useLive } from '../../composables/useLive'
import type { Person } from '../../types/person'
import type { DemoTask, Panel, Workstation } from '../../types/studio'
import StudioToolbar from '../layout/StudioToolbar.vue'
import SceneSummary from './SceneSummary.vue'
import SceneControls from './SceneControls.vue'

const desktop = !!window.studio?.workspace
const { live, screens } = useLive()

const props = defineProps<{
  team: Person[]
  stations: Workstation[]
  demo: DemoTask
  message: string
  outside: boolean
  panelOpen: boolean
}>()
const emit = defineEmits<{
  village: []
  show: [panel?: Panel]
  open: [index: number]
  task: [id: string, index: number]
  locate: [index: number]
  notify: [message: string]
  toggleMeeting: []
}>()

const spotIcons = [BriefcaseBusiness, Presentation, Coffee]
const {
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
  zoom,
  overview,
  focus,
  activity,
  portrait,
  react,
  replace,
} = useScene(
  props,
  (index) => emit('open', index),
  (message) => emit('notify', message),
  () => emit('village'),
)

watch(ready, () => pause(props.panelOpen || props.outside))
useKeyboard({
  outside: () => props.outside,
  panelOpen: () => props.panelOpen,
  firstPerson: () => fp.value,
  locked: () => locked.value,
  show: (panel) => emit('show', panel),
  mode,
  interact: () => emit('open', near.value),
  meeting: () => (live.value ? emit('locate', props.team.length + 1) : emit('show', 'meeting')),
  toggleTags: () => (tags.value = !tags.value),
})

defineExpose({
  activity,
  react,
  fp,
  tags,
  software,
  high,
  mode,
  locate,
  pause,
  focus,
  overview,
  replace,
})
</script>

<template>
  <section v-show="!outside" class="stage" :class="{ portrait, 'ws-office': desktop }">
    <canvas ref="canvas"></canvas>
    <div v-if="!ready" class="load">{{ tr(error || '正在布置工作室…') }}</div>
    <div v-show="!fp && ready" class="labels" :class="{ many: team.length > 12 }">
      <button
        v-for="(station, i) in stations"
        :key="i"
        :ref="
          (el) => {
            if (el) labels[i] = el as HTMLElement
          }
        "
        v-show="station.status !== '会议中' && (tags || i === current || i === hint)"
        class="pin"
        :class="{
          'ws-label': desktop,
          place: i >= team.length,
          assigned: live && !desktop && i < team.length && !!screens[i]?.id,
          problem: ['有工具失败', '失败', '未确认', '已中断', '需要处理'].includes(station.status),
          active:
            station.status === '模拟协作' ||
            station.status === '工作中' ||
            (!desktop && !live && i === current && demo.phase !== 4),
        }"
        :title="
          tr(
            i < team.length
              ? station.name +
                  ' · ' +
                  station.role +
                  ' · ' +
                  station.status +
                  (station.work ? '\n' + station.work.title + '\n' + station.work.detail : '')
              : station.role,
          )
        "
        @click="emit('open', i)"
        @mouseenter="hint = i"
        @mouseleave="hint = -1"
      >
        <component v-if="i >= team.length" :is="spotIcons[i - team.length]" /><i v-else /><span
          class="desk-name"
          >{{ tr(station.name) }}</span
        >
        <span v-if="i < team.length" class="pinRole">{{ tr(station.role) }}</span>
        <small
          v-if="station.work && i < team.length"
          class="work-label"
          @click.stop="emit('task', station.work.taskId, i)"
          :title="'查看' + station.name + '的成果'"
          :class="{ ready: station.status === '已交付' }"
        >
          <span>{{ station.work.step || station.status }}</span><b
            >{{ station.work.done }}/{{ station.work.total }}</b
          >
          <span v-if="i === hint" class="work-tip"
            >{{ station.work.title }}<br />{{ station.work.detail }}</span
          >
        </small>
        <small v-else-if="live && !desktop && screens[i]?.output && i === hint" class="realHover"
          >{{ tr(station.status) }} · {{ tr(screens[i].kind) }} ·
          {{ screens[i].output.slice(-88) }}</small
        >
        <small v-else-if="i === hint && i < team.length">{{ tr(station.status) }}</small>
      </button>
    </div>
    <SceneSummary
      v-if="!desktop || team.length || live"
      :fp="fp"
      :stations="stations"
      :meeting="demo.meeting"
      :phase="demo.phase"
      :title="title"
      @show="emit('show', $event)"
    />
    <SceneControls
      :fp="fp"
      :near="near"
      :stations="stations"
      :message="message"
      v-model:tags="tags"
      @zoom="zoom"
      @overview="overview"
    />
    <StudioToolbar
      :fp="fp"
      :locked="locked"
      :phase="demo.phase"
      :meeting="demo.meeting"
      :count="team.length"
      @show="emit('show', $event)"
      @locate="emit('locate', $event)"
      @toggle-meeting="emit('toggleMeeting')"
      @explore="mode(true)"
      @overview="mode(false)"
      @village="emit('village')"
    />
  </section>
</template>

<style scoped>
.pin .work-label {
  display: flex;
  gap: 6px;
  align-items: center;
  max-width: clamp(112px, 11vw, 164px);
  bottom: calc(100% + 2px);
  padding: 3px 7px;
  border-radius: inherit;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  background: #102336f2;
  color: #ffda98;
  border: 1px solid #aacde444;
}
.work-label > span:first-child {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.work-label b {
  font-size: 10px;
}
.work-tip {
  position: absolute;
  bottom: calc(100% + 5px);
  width: 220px;
  left: 50%;
  transform: translateX(-50%);
  padding: 9px;
  background: #102336;
  border: 1px solid #a3d0de80;
  color: #e7f7fc;
  white-space: normal;
  overflow-wrap: anywhere;
  line-height: 1.6;
}
.pin:hover {
  z-index: 3;
}
.pin.active .work-label {
  color: #76ffe2;
  border-color: #56dfb999;
}
.pin .work-label.ready {
  color: #acdbff;
}
.portrait > :not(canvas) {
  visibility: hidden !important;
}
.portrait .labels {
  display: none !important;
}
</style>
