<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import {
  Users,
  Plus,
  Blocks,
  BookOpen,
  Unplug,
  Building2,
  X,
  FolderOpen,
  LocateFixed,
  ChevronRight,
  Trash2,
} from 'lucide-vue-next'
import ThemePicker from '../components/layout/ThemePicker.vue'
import { saveError } from '../composables/town'
import StaffForm from './StaffForm.vue'
import ServiceManager from './ServiceManager.vue'
import Skills from './Skills.vue'
import Projects from './Projects.vue'
import TeamTasks from './TeamTasks.vue'
import ToolApproval from './ToolApproval.vue'
import { workByEmployee, memberStage } from './teamProgress'
import { call, data, refresh, error, notice, projectName, toast, type Employee } from './state'
import './workspace.css'
const pages = {
  staff: '员工名册',
  employee: '配置员工',
  connections: 'AI 接口',
  skills: '技能中心',
  servers: 'MCP 服务',
  projects: '项目管理',
  tasks: '团队任务',
}
type Page = keyof typeof pages
defineProps<{ welcome: boolean; outside: boolean }>()
const emit = defineEmits<{
  home: []
  active: [value: boolean]
  locate: [index: number]
  interact: [index: number]
  retry: []
}>()
const page = ref<Page | null>(null)
const taskId = ref('')
const taskEmployee = ref<number>()
const deleteDialog = ref<HTMLDialogElement>()
const removing = ref<Employee>()
const deleting = ref(false)
function askRemove(person: Employee) {
  if (workByEmployee.value.has(person.id)) return toast('员工仍在团队任务中，请先结束该任务')
  if (data.threads.some((t) => t.employee === person.id && data.busy.includes(t.id)))
    return toast('请先停止该员工正在进行的对话')
  removing.value = person
  deleteDialog.value?.showModal()
}
async function removeEmployee() {
  const person = removing.value
  if (!person || deleting.value) return
  deleting.value = true
  try {
    await call('remove', { type: 'staff', id: person.id })
    await refresh()
    toast('已删除员工「' + person.name + '」')
  } catch (e) {
    error(e)
  } finally {
    deleteDialog.value?.close()
    deleting.value = false
  }
}
const employee = ref(0)
const service = ref<InstanceType<typeof ServiceManager>>()
const dialogTitle = computed(() => {
  if (!page.value) return ''
  if (page.value === 'connections') return service.value?.dialogTitle ?? pages.connections
  return page.value === 'employee' && !selected.value ? '添加员工' : pages[page.value]
})
const activeProject = computed(() => data.projects.find((p) => p.id === data.activeProject))
const returnToPerson = ref(false)
function finishEmployee() {
  if (returnToPerson.value) interact(employee.value)
  else show('staff')
}
function dismiss() {
  if (returnToPerson.value) return interact(employee.value)
  if (!service.value?.back()) close()
}
const selected = computed(() => data.staff.find((s) => s.id === employee.value))
watch(page, (value) => emit('active', !!value), { flush: 'sync' })
function show(tab: Page, id = 0, fromPerson = false) {
  taskId.value = ''
  taskEmployee.value = undefined
  returnToPerson.value = fromPerson
  notice.value = ''
  if (page.value === 'connections' && tab === page.value) service.value?.back()
  employee.value = id
  page.value = tab
}
function close() {
  page.value = null
}
function locate(index: number) {
  close()
  emit('locate', index)
}
function interact(id: number) {
  const i = data.staff.findIndex((p) => p.id === id)
  close()
  if (i >= 0) emit('interact', i)
}
function showTask(id: string, employeeId?: number) {
  show('tasks')
  taskId.value = id
  taskEmployee.value = employeeId
}
defineExpose({ show, close, showTask })
let off: () => void
onMounted(() => {
  off = window.studio!.workspace!.subscribe((e) => {
    if (e.openTasks) show('tasks')
    if (e.started || e.finished || e.team) refresh().catch(error)
  })
})
onBeforeUnmount(() => {
  off?.()
})
</script>
<template>
  <div class="ws workspace-tools">
    <ToolApproval />
    <div class="ws-top">
      <strong class="ws-brand"><i></i>Deskfolk</strong>
      <ThemePicker />
      <div class="ws-spacer"></div>
      <button v-if="saveError" class="danger" @click="emit('retry')">保存失败 · 重试</button>
      <button :class="{ chosen: !page && !outside }" @click="emit('home')">
        <Building2 />办公室
      </button>
      <button
        :class="{ chosen: ['staff', 'employee'].includes(page || '') }"
        @click="show('staff')"
      >
        <Users />员工名册 <small>{{ data.staff.length }}</small>
      </button>
      <button
        class="project-nav"
        aria-label="项目管理"
        :title="activeProject?.path || '普通对话'"
        :class="{ chosen: page === 'projects' }"
        @click="show('projects')"
      >
        <FolderOpen />项目管理<small v-if="activeProject">{{
          projectName(activeProject.path)
        }}</small>
      </button>
      <button :class="{ chosen: page === 'connections' }" @click="show('connections')">
        <Unplug />AI 接口
      </button>
      <button :class="{ chosen: page === 'skills' }" @click="show('skills')">
        <BookOpen />技能中心
      </button>
      <button :class="{ chosen: page === 'servers' }" @click="show('servers')">
        <Blocks />MCP 服务
      </button>
      <button aria-label="团队任务" :class="{ chosen: page === 'tasks' }" @click="show('tasks')">
        团队任务<small v-if="data.teamTasks.length">{{ data.teamTasks.length }}</small>
      </button>
      <button class="ws-primary" @click="show('employee')"><Plus />添加员工</button>
      <slot />
    </div>
    <div v-if="welcome && !data.staff.length && !page" class="ws-welcome">
      <small>DESKFOLK　/　0 位员工</small>
      <h2>组建你的 AI 团队</h2>
      <p>在员工配置里选择接口和模型，点工位即可提问。</p>
      <div class="ws-line ws-start">
        <button @click="show('connections')"><Unplug />配置 AI 接口</button>
        <button class="ws-primary" @click="show('employee')">添加第一位员工<ChevronRight /></button>
      </div>
    </div>
    <div
      class="ws-shade"
      :class="{ 'ws-editing': page === 'employee' }"
      v-if="page"
      @click.self="dismiss"
    >
      <div class="ws-panel" role="dialog" :aria-label="dialogTitle">
        <div class="ws-heading">
          <h2>
            {{ dialogTitle }}
          </h2>
          <button title="关闭" @click="dismiss"><X /></button>
        </div>
        <div class="ws-body" v-if="page === 'staff'">
          <dialog
            ref="deleteDialog"
            class="ws-panel remove-staff"
            aria-labelledby="remove-staff-title"
            @keydown.stop
            @close="removing = undefined"
          >
            <div class="ws-heading">
              <h2 id="remove-staff-title">删除员工？</h2>
            </div>
            <div class="ws-body">
              <strong>{{ removing?.name }} · {{ removing?.role }}</strong>
              <p>
                员工将从名册和办公室移除，技能与 MCP
                工具授权将收回。个人对话保留在本机，不再显示。团队任务记录和已交付的文件不受影响。
              </p>
              <div class="ws-line">
                <button autofocus :disabled="deleting" @click="deleteDialog?.close()">取消</button>
                <button class="danger" :disabled="deleting" @click="removeEmployee">
                  确认删除
                </button>
              </div>
            </div>
          </dialog>
          <div class="ws-line">
            <p>共 {{ data.staff.length }} 位员工 · {{ data.busy.length }} 个任务进行中</p>
            <button class="ws-primary" @click="show('employee')"><Plus />添加员工</button>
          </div>
          <div class="ws-empty" v-if="!data.staff.length">
            名册为空，添加第一位员工后将自动生成工位。
          </div>
          <div class="ws-entry" v-for="(s, i) in data.staff" :key="s.id">
            <b class="ws-avatar">{{ s.name.slice(0, 1) }}</b>
            <div class="grow">
              <strong>{{ s.name }}</strong>　{{ s.role }}
              <button
                v-for="{ task, person } in workByEmployee.get(s.id)"
                :key="task.id"
                class="staff-task"
                @click="showTask(task.id, s.id)"
              >
                {{ memberStage(person) }} · {{ person.done }}/{{ person.total }}　{{ task.goal }}
                <ChevronRight />
              </button>
              <p>
                {{ s.model || '未配置 AI' }} · {{ s.skills.length }} 项技能 ·
                {{ s.grants.length }} 个工具
              </p>
            </div>
            <button @click="locate(i)"><LocateFixed />定位</button>
            <button @click="show('employee', s.id)">编辑</button>
            <button class="ws-primary" @click="interact(s.id)">互动与对话</button>
            <button
              class="danger"
              title="删除员工"
              :aria-label="'删除员工 ' + s.name"
              @click="askRemove(s)"
            >
              <Trash2 />
            </button>
          </div>
        </div>
        <StaffForm
          v-else-if="page === 'employee'"
          :key="employee"
          :employee="selected"
          @done="finishEmployee"
        />
        <ServiceManager
          v-else-if="page === 'servers' || page === 'connections'"
          ref="service"
          :key="page"
          :servers="page === 'servers'"
        />
        <Skills v-else-if="page === 'skills'" />
        <Projects v-else-if="page === 'projects'" />
        <TeamTasks
          v-else-if="page === 'tasks'"
          :key="taskId"
          :initial-id="taskId"
          :initial-employee="taskEmployee"
          @locate="locate"
        />
      </div>
    </div>
    <div v-if="notice" class="ws-notice" role="status" @click="notice = ''">{{ notice }}</div>
  </div>
</template>
<style scoped>
.remove-staff:not([open]) {
  display: none;
}
.remove-staff[open] {
  margin: auto;
  padding: 0;
  width: min(440px, 90vw);
  color: var(--ink);
  overflow-wrap: anywhere;
}
.remove-staff::backdrop {
  background: var(--shadow);
  backdrop-filter: blur(4px);
}
.remove-staff .ws-line {
  justify-content: flex-end;
}
</style>
