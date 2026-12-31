<script setup lang="ts">
import { tr } from '../i18n'
import { refreshThemes } from '../composables/themes'
import Village from '../components/scene/Village.vue'
import TownPanel from '../components/panels/TownPanel.vue'
import {
  useTownStorage,
  town,
  record,
  rollEvent,
  member,
  indexOfMember,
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
import Workspace from '../workspace/Workspace.vue'
import Chat from '../workspace/Chat.vue'
import { Settings2 } from 'lucide-vue-next'
import { data } from '../workspace/state'
import {
  focusTask,
  memberStage,
  memberStatus,
  workByEmployee,
  labels,
} from '../workspace/teamProgress'
import type { Panel } from '../types/studio'
import { useLive } from '../composables/useLive'
import type { Person } from '../types/person'
import { getStations } from '../utils/team'

const { live, screens, task } = useLive()

const scene = useTemplateRef<InstanceType<typeof StudioScene>>('scene')
const { message, toast } = useToast()
const desktop = !!window.studio?.workspace
const workspace = useTemplateRef<InstanceType<typeof Workspace>>('workspace')
const workspaceOpen = ref(false)
const retry = useTownStorage()
void refreshThemes()
const { team, saving, saveMember } = useTeam()
const sceneKey = computed(() => (desktop ? team.value.length : 'preview'))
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
  if (blocked.value || outside.value) return
  outside.value = true
  scene.value?.pause(true)
}
function home(first?: boolean) {
  outside.value = false
  scene.value?.pause(false)
  if (first !== undefined) scene.value?.mode(first)
}
function returnToOffice() {
  show()
  home(false)
}
function openShop() {
  shopTab.value = 2
  show('town')
}
const {
  visiting,
  panel,
  selected,
  show: display,
  open: interact,
} = usePanel(
  () => team.value.length,
  (visible) => scene.value?.pause(visible || outside.value || workspaceOpen.value),
  desktop ? () => workspace.value?.showTask(focusTask.value?.id ?? '') : undefined,
)
const blocked = computed(() => !!panel.value || workspaceOpen.value)
watch(team, (next, previous) => {
  if (!desktop || !['person', 'edit'].includes(panel.value)) return
  const id = previous[selected.value]?.id
  const index = next.findIndex((p) => p.id === id)
  if (index < 0) display()
  else selected.value = index
})
watch([blocked, outside, scene], () => scene.value?.pause(blocked.value || outside.value), {
  flush: 'post',
})
function show(target?: Panel) {
  if (workspaceOpen.value) workspace.value?.close()
  display(target)
}
const employee = computed(() =>
  panel.value === 'person' && desktop
    ? data.staff.find((p) => p.id === team.value[selected.value]?.id)
    : undefined,
)
function onWorkspace(active: boolean) {
  workspaceOpen.value = active
  if (active && panel.value) display()
}
function manage(tab: 'employee' | 'projects' | 'connections', id?: number) {
  const fromPerson = tab === 'employee' && !!id && panel.value === 'person'
  display()
  workspace.value?.show(tab, id, fromPerson)
}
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
  const all = getStations(team.value, demo, live.value && !desktop ? screens.value : undefined)
  if (desktop) {
    const busy = new Set(
      data.threads.filter((t) => data.busy.includes(t.id)).map((t) => t.employee),
    )
    data.staff.forEach((person, i) => {
      all[i].status = '待命'
      const assignment = workByEmployee.value.get(person.id)?.[0]
      if (assignment) {
        const { task, person: work } = assignment
        all[i].role = work.role
        all[i].status = memberStatus(work)
        all[i].work = {
          taskId: task.id,
          title: task.goal,
          done: work.done,
          total: work.total,
          step: memberStage(work)
            .replace('正在等待模型回复', '等待模型')
            .replace('正在撰写成果', '撰写成果')
            .replace('正在准备上下文', '准备中'),
          job: work.job,
          upstream: work.upstream,
          detail: [memberStage(work), work.job, work.instruction].filter(Boolean).join(' · '),
        }
      }
      if (busy.has(person.id) && !assignment) {
        all[i].status = '工作中'
        all[i].aiBusy = true
      }
    })
    const task = focusTask.value
    if (task) {
      const boss = all[team.value.length]
      boss.status = labels[task.state]
      boss.work = {
        taskId: task.id,
        title: task.goal,
        detail: boss.status,
        done: task.done,
        total: task.total,
      }
    }
  }
  const p = town.project
  if (p && p.stage < p.team.length) {
    const i = indexOfMember(team.value, p.team[p.stage])
    if (all[i]?.status === '待命') all[i].status = '模拟协作'
  }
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
    if (town.project && town.project.stage < town.project.team.length) {
      advanceProject(team.value)
      if (!blocked.value) toast('模拟协作 · ' + town.log[0])
    }
    if (ticks % 10 === 4 && rollEvent(team.value) && !blocked.value)
      toast(town.log[0] + ' · 查看小镇')
    if (ticks % 5 === 2 && !blocked.value && !demo.meeting && !outside.value && !scene.value?.fp) {
      const candidates = team.value
        .map((_, i) => i)
        .filter(
          (i) =>
            !stations.value[i].work &&
            !['工作中', '会议中', '模拟协作'].includes(stations.value[i].status),
        )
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
  const work = stations.value[i].work
  if (work) return [work.title, work.detail, '交付 ' + work.done + '/' + work.total].join(' · ')
  if (stations.value[i].aiBusy) return tr('正在工作中，点「会话」可查看进行中的任务。')
  if (live.value && !desktop) {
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
  if (!stations.value[index]) return
  const target = stations.value[index].status === '会议中' ? team.value.length + 1 : index
  show()
  scene.value?.locate(target)
  toast('已到达 · ' + stations.value[target].role + '   按 E 互动')
}

function changeMeeting() {
  if (outside.value) home()
  toggleMeeting()
  if (demo.meeting) {
    scene.value?.mode(false)
    scene.value?.focus(team.value.length + 1)
  } else scene.value?.overview()
}

function restartDemo() {
  reset()
  show()
}
</script>

<template>
  <main :class="{ fp: scene?.fp }" :data-desktop="desktop ? town.desktopTheme : undefined">
    <Workspace
      v-if="desktop"
      ref="workspace"
      :outside="outside"
      :welcome="!outside && !panel && !scene?.fp"
      @locate="go"
      @active="onWorkspace"
      @home="returnToOffice"
      @interact="interact"
      @retry="retry"
    >
      <StudioHeader
        :fp="scene?.fp ?? false"
        :outside="outside"
        :remaining="remaining"
        @village="village?.returnStreet()"
        @show="show"
        @notify="toast"
      />
    </Workspace>
    <StudioHeader
      v-else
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
      :key="sceneKey"
      :outside="outside"
      @village="street"
      :team="team"
      :stations="stations"
      :demo="demo"
      :message="message"
      @notify="toast"
      :panel-open="blocked"
      @show="show"
      @open="interact"
      @task="(id, index) => workspace?.showTask(id, team[index]?.id)"
      @locate="go"
      @toggle-meeting="changeMeeting"
    />

    <Village
      ref="village"
      v-if="outside"
      :blocked="blocked"
      :stations="stations"
      :remaining="remaining"
      @home="home()"
      @focus="setFocus"
      @show="show"
      @shop="openShop"
      @locate="go"
    />
    <div v-if="outside && message" class="toast glass" role="status">
      {{ tr(message) }}
    </div>
    <PanelShell v-if="panel" :panel="panel" :live="live" @close="show()">
      <template v-if="employee" #heading>
        <div class="desk-id">
          <h2>{{ employee.name }} · {{ employee.role }}</h2>
          <small
            >工位 {{ String(selected + 1).padStart(2, '0') }}　{{
              stations[selected].status
            }}</small
          >
        </div>
        <button
          v-if="stations[selected]?.work"
          class="desk-edit"
          @click="workspace?.showTask(stations[selected].work!.taskId, employee.id)"
        >
          查看成果
        </button>
        <button class="desk-edit" title="配置员工" @click="manage('employee', employee.id)">
          <Settings2 />配置员工
        </button>
      </template>
      <StaffInteraction
        v-if="visiting && team[selected]"
        :key="selected"
        :index="member(team, selected)"
        :name="team[selected].name"
        :progress="progress"
        @react="scene?.react(selected, $event)"
      />
      <Chat
        v-if="employee"
        :key="employee.id"
        :employee="employee"
        @configure="manage('employee', employee.id)"
        @projects="manage('projects')"
        @connect="manage('connections')"
      />
      <TownPanel :initial-tab="shopTab" v-if="panel === 'town'" :team="team" @work="show('task')" />
      <CodexPanel
        v-else-if="panel === 'codex'"
        :team="team"
        @locate="go(desktop ? team.length : $event)"
      />
      <button
        v-else-if="desktop && !team.length && ['task', 'meeting', 'staff'].includes(panel)"
        class="primary"
        @click="manage('employee')"
      >
        {{ tr('添加第一位员工') }}
      </button>
      <StaffList
        v-else-if="panel === 'staff'"
        :team="team"
        :stations="stations"
        @open="interact"
        @locate="go"
      />
      <StaffDetail
        v-else-if="panel === 'person'"
        :person="team[selected]"
        :selected="selected"
        :status="stations[selected].status"
        :ai-busy="stations[selected].aiBusy"
        :demo="demo"
        v-model:note="note"
        @edit="desktop ? manage('employee', team[selected].id) : show('edit')"
        @show="show"
        @locate="go"
        @supplement="supplement"
        @advance="advance"
      />
      <StaffEditor
        v-else-if="panel === 'edit'"
        :team="team"
        :person="team[selected]"
        :index="selected"
        :saving="saving"
        @save="save"
      />
      <TaskPanel
        v-else-if="!desktop && (panel === 'task' || panel === 'meeting')"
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
      <CafePanel v-else-if="panel === 'cafe'" @locate="go(team.length + 2)" />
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
