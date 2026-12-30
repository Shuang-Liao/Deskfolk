<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import StudioHeader from '../components/layout/StudioHeader.vue'
import PanelShell from '../components/layout/PanelShell.vue'
import StudioScene from '../components/scene/StudioScene.vue'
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

const { live, screens } = useLive()

const scene = useTemplateRef<InstanceType<typeof StudioScene>>('scene')
const { message, toast } = useToast()
const { team, saveMember } = useTeam()
const { panel, selected, show, open } = usePanel((visible) => scene.value?.pause(visible))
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
const stations = computed(() =>
  getStations(team.value, demo, live.value ? screens.value : undefined),
)

function save(draft: Person) {
  const result = saveMember(selected.value, draft)
  if (!result) return
  if (result.styleChanged) scene.value?.replace(selected.value, draft.style)
  toast(result.persisted ? '已保存在本机' : '本次有效，未能保存到本机')
  show('person')
}

function go(index: number) {
  const target = stations.value[index].status === '会议中' ? MEETING_ROOM : index
  show()
  scene.value?.locate(target)
  toast('已到达 · ' + stations.value[target].role + '   按 E 互动')
}

function changeMeeting() {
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
      @mode="scene?.mode($event)"
      @show="show"
      @notify="toast"
    />
    <StudioScene
      ref="scene"
      :team="team"
      :stations="stations"
      :demo="demo"
      :message="message"
      :panel-open="!!panel"
      @show="show"
      @open="open"
      @locate="go"
      @toggle-meeting="changeMeeting"
    />

    <PanelShell v-if="panel" :panel="panel" :live="live" @close="show()">
      <CodexPanel v-if="panel === 'codex'" :team="team" @locate="go" />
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
