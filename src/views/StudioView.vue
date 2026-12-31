<script setup lang="ts">
import { tr } from '../i18n'
import { refreshThemes } from '../composables/themes'
import Village from '../components/scene/Village.vue'
import TownPanel from '../components/panels/TownPanel.vue'
import {
  useTownStorage,
  town,
  record,
  events,
  advanceProject,
  observeTurn,
} from '../composables/town'
import { ref, computed, useTemplateRef, onMounted, onBeforeUnmount, watch } from 'vue'
import StudioHeader from '../components/layout/StudioHeader.vue'
import PanelShell from '../components/layout/PanelShell.vue'
import StudioScene from '../components/scene/StudioScene.vue'
import StaffInteraction from '../components/staff/StaffInteraction.vue'
import StaffList from '../components/staff/StaffList.vue'
import StaffDetail from '../components/staff/StaffDetail.vue'
import StaffEditor from '../components/staff/StaffEditor.vue'
import TaskPanel from '../components/task/TaskPanel.vue'
import SettingsPanel from '../components/settings/SettingsPanel.vue'
import HelpPanel from '../components/settings/HelpPanel.vue'
import CafePanel from '../components/panels/CafePanel.vue'
import CodexPanel from '../components/panels/CodexPanel.vue'
import { useTeam } from '../composables/useTeam'
import { usePanel } from '../composables/usePanel'
import { useStudioMode } from '../composables/useStudioMode'
import { useDemoTask } from '../composables/useDemoTask'
import { useToast } from '../composables/useToast'
import { MEETING_ROOM } from '../constants/studio'
import { useLive } from '../composables/useLive'
import type { Person } from '../types/person'
import { getStations } from '../utils/team'

const { live, screens, task } = useLive()

const scene = useTemplateRef<InstanceType<typeof StudioScene>>('scene')
const { message, toast } = useToast()
useTownStorage()
void refreshThemes()
const { team, saving, saveMember } = useTeam()
const village = useTemplateRef<InstanceType<typeof Village>>('village')
const outside = ref(false)
const shopTab = ref(0)
const now = ref(Date.now())
const remaining = computed(() => {
  const s = Math.ceil((town.focusUntil - now.value) / 1000)
  return s > 0 ? '专注 ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : ''
})
function setFocus(minutes: number) {
  now.value = Date.now()
  town.focusUntil = minutes ? now.value + minutes * 60000 : 0
}
function street() {
  if (panel.value || outside.value) return
  outside.value = true
  scene.value?.pause(true)
}
function home(first?: boolean) {
  outside.value = false
  scene.value?.pause(false)
  if (first !== undefined) scene.value?.mode(first)
}
function openShop() {
  shopTab.value = 2
  show('town')
}
const { visiting, panel, selected, show, open } = usePanel((visible) =>
  scene.value?.pause(visible || outside.value),
)
watch(panel, (p) => {
  if (!p) shopTab.value = 0
})
const { demo, note, feedback, reset, advance, back, supplement, toggleMeeting } = useDemoTask(
  team,
  show,
  toast,
)
const { changeMode } = useStudioMode(
  () => {
    if (demo.meeting) changeMeeting()
  },
  show,
  toast,
)
const stations = computed(() => {
  const all = getStations(team.value, demo, live.value ? screens.value : undefined)
  const p = town.project
  if (!live.value && p && p.stage < 3 && all[p.team[p.stage]].status === '待命')
    all[p.team[p.stage]].status = '模拟协作'
  return all
})

watch(task, (next, prev) => {
  if (!live.value) return
  const before = town.real
  observeTurn(next, prev)
  if (town.real > before) toast(town.log[0])
})
let clock = 0
let timer = 0
let ticks = 0
onMounted(() => {
  clock = window.setInterval(() => {
    now.value = Date.now()
    if (town.focusUntil && town.focusUntil <= now.value) {
      town.focusUntil = 0
      record('本轮专注结束，起来走走吧！')
      toast(town.log[0])
    }
  }, 1000)
  timer = window.setInterval(() => {
    if (document.hidden) return
    ticks++
    if (town.project && town.project.stage < 3) {
      advanceProject(team.value.map((p) => p.name))
      if (!panel.value) toast('模拟协作 · ' + town.log[0])
    }
    if (ticks % 10 === 4 && town.event < 0 && !town.project) {
      town.event = Math.floor(Math.random() * events.length)
      const e = events[town.event]
      record('模拟事件 · ' + team.value[e.who].name + '提出了「' + e.title + '」')
      if (!panel.value) toast(town.log[0] + ' · 查看小镇')
    }
    if (ticks % 5 === 2 && !panel.value && !demo.meeting && !outside.value && !scene.value?.fp) {
      const candidates = team.value
        .map((_, i) => i)
        .filter((i) => !['工作中', '会议中', '模拟协作'].includes(stations.value[i].status))
      if (!candidates.length) return
      const i = candidates[Math.floor(Math.random() * candidates.length)]
      const j = i % 4 === 3 ? i - 1 : i + 1
      const kind = candidates.includes(j) ? ticks % 3 : ticks % 2
      const name = team.value[i].name
      const line =
        kind === 0
          ? name + ' 正在喝咖啡'
          : kind === 1
            ? name + ' 汇报 · ' + stations.value[i].status
            : name + ' 到 ' + team.value[j].name + ' 的工位交流'
      scene.value?.activity(i, kind)
      record(line)
      toast(line)
    }
  }, 4000)
})
onBeforeUnmount(() => {
  clearInterval(timer)
  clearInterval(clock)
})

const progress = computed(() => {
  const i = selected.value
  const status = stations.value[i].status
  if (live.value) {
    const screen = screens.value[i]
    const detail = screen.output ? screen.output.slice(-100) : screen.title || tr(screen.emptyHint)
    return [tr(status), detail].filter(Boolean).join(' · ')
  }
  if (status === '模拟协作')
    return tr('正在处理「') + town.project?.title + tr('」，可在小镇查看交接记录。')
  if (status === '待命') return tr('我现在待命，随时可以接新任务。')
  return [status, demo.title, demo.stage.label, demo.stage.description].map(tr).join(' · ')
})

async function save(draft: Person) {
  const index = selected.value
  const result = await saveMember(index, draft)
  if (!result) return
  if (result.styleChanged) scene.value?.replace(index, team.value[index].style)
  toast(result.persisted ? '已保存在本机' : '本次有效，未能保存到本机')
  if (panel.value === 'edit' && selected.value === index) show('person')
}

function go(index: number) {
  if (outside.value) home()
  const target = stations.value[index].status === '会议中' ? MEETING_ROOM : index
  show()
  scene.value?.locate(target)
  toast('已到达 · ' + stations.value[target].role + '   按 E 互动')
}

function changeMeeting() {
  if (outside.value) home()
  toggleMeeting()
  if (demo.meeting) {
    scene.value?.mode(false)
    scene.value?.focus(MEETING_ROOM)
  } else scene.value?.overview()
}

function restartDemo() {
  reset()
  show()
}
</script>

<template>
  <main :class="{ fp: scene?.fp }">
    <StudioHeader
      :fp="scene?.fp ?? false"
      @mode="home($event)"
      :outside="outside"
      :remaining="remaining"
      @village="outside ? village?.returnStreet() : street()"
      @show="show"
      @notify="toast"
    />
    <StudioScene
      ref="scene"
      :outside="outside"
      @village="street"
      :team="team"
      :stations="stations"
      :demo="demo"
      :message="message"
      @notify="toast"
      :panel-open="!!panel"
      @show="show"
      @open="open"
      @locate="go"
      @toggle-meeting="changeMeeting"
    />

    <Village
      ref="village"
      v-if="outside"
      :blocked="!!panel"
      :stations="stations"
      :remaining="remaining"
      @home="home()"
      @focus="setFocus"
      @show="show"
      @shop="openShop"
      @locate="go"
    />
    <div v-if="outside && message" class="toast glass" role="status">{{ tr(message) }}</div>
    <PanelShell v-if="panel" :panel="panel" :live="live" @close="show()">
      <StaffInteraction
        v-if="visiting"
        :key="selected"
        :index="selected"
        :name="team[selected].name"
        :progress="progress"
        @react="scene?.react(selected, $event)"
      />
      <TownPanel :initial-tab="shopTab" v-if="panel === 'town'" :team="team" @work="show('task')" />
      <CodexPanel v-else-if="panel === 'codex'" :team="team" @locate="go" />
      <StaffList
        v-else-if="panel === 'staff'"
        :team="team"
        :stations="stations"
        @open="open"
        @locate="go"
      />
      <StaffDetail
        v-else-if="panel === 'person'"
        :person="team[selected]"
        :selected="selected"
        :status="stations[selected].status"
        :demo="demo"
        v-model:note="note"
        @edit="show('edit')"
        @show="show"
        @locate="go"
        @supplement="supplement"
        @advance="advance"
      />
      <StaffEditor
        v-else-if="panel === 'edit'"
        :person="team[selected]"
        :index="selected"
        :saving="saving"
        @save="save"
      />
      <TaskPanel
        v-else-if="panel === 'task' || panel === 'meeting'"
        :panel="panel"
        :demo="demo"
        :team="team"
        v-model:feedback="feedback"
        @toggle-meeting="changeMeeting"
        @locate="go"
        @show-meeting="show('meeting')"
        @back="back"
        @advance="advance"
      />
      <CafePanel v-else-if="panel === 'cafe'" @locate="go" />
      <HelpPanel v-else-if="panel === 'help'" :live="live" @start="show('task')" />
      <SettingsPanel
        v-else-if="panel === 'prefs' && scene"
        v-model:tags="scene.tags"
        v-model:high="scene.high"
        :software="scene.software"
        @change-mode="changeMode"
        @restart-demo="restartDemo"
      />
    </PanelShell>
  </main>
</template>
