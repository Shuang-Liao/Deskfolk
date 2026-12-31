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
} from 'lucide-vue-next'
import ThemePicker from '../components/layout/ThemePicker.vue'
import { saveError } from '../composables/town'
import StaffForm from './StaffForm.vue'
import ServiceManager from './ServiceManager.vue'
import Skills from './Skills.vue'
import Projects from './Projects.vue'
import { data, refresh, error, notice, projectName } from './state'
import './workspace.css'
const pages = {
  staff: '员工名册',
  employee: '配置员工',
  connections: 'AI 接口',
  skills: '技能中心',
  servers: 'MCP 服务',
  projects: '项目管理',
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
defineExpose({ show, close })
let off: () => void
onMounted(() => {
  off = window.studio!.workspace!.subscribe((e) => {
    if (e.started || e.finished) refresh().catch(error)
  })
})
onBeforeUnmount(() => {
  off?.()
})
</script>
<template>
  <div class="ws workspace-tools">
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
              <p>
                {{ s.model || '未配置 AI' }} · {{ s.skills.length }} 项技能 ·
                {{ s.grants.length }} 个工具
              </p>
            </div>
            <button @click="locate(i)"><LocateFixed />定位</button>
            <button @click="show('employee', s.id)">编辑</button>
            <button class="ws-primary" @click="interact(s.id)">互动与对话</button>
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
      </div>
    </div>
    <div v-if="notice" class="ws-notice" role="status" @click="notice = ''">{{ notice }}</div>
  </div>
</template>
