<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import {
  Users,
  Plus,
  Blocks,
  BookOpen,
  Unplug,
  Building2,
  X,
  MessageSquare,
  LocateFixed,
  Settings2,
  ChevronRight,
} from 'lucide-vue-next'
import Office from './Office.vue'
import StaffForm from './StaffForm.vue'
import ServiceManager from './ServiceManager.vue'
import Skills from './Skills.vue'
import Chat from './Chat.vue'
import { data, refresh, error, notice, toast } from './state'
import './workspace.css'
const pages = {
  staff: '员工名册',
  employee: '配置员工',
  connections: 'AI 接口',
  skills: '技能中心',
  servers: 'MCP 服务',
  chat: '员工对话',
}
type Page = keyof typeof pages
const page = ref<Page | null>(null),
  employee = ref(0),
  ready = ref(false)
const office = ref<InstanceType<typeof Office>>()
const selected = computed(() => data.staff.find((s) => s.id === employee.value))
const sceneKey = computed(() =>
  JSON.stringify(data.staff.map((s) => [s.id, s.style, s.name, s.role])),
)
function show(tab: Page, id = 0) {
  notice.value = ''
  employee.value = id
  page.value = tab
}
function open(i: number) {
  const staff = data.staff[i]
  if (staff) show('chat', staff.id)
  else if (i === data.staff.length) show('staff')
  else toast(i === data.staff.length + 1 ? '会议室 · 第一版支持独立派工' : '咖啡休息区 · 休息一下')
}
function locate(index: number) {
  page.value = null
  office.value?.locate(index)
}
function key(e: KeyboardEvent) {
  if (e.key === 'Escape' && !document.pointerLockElement) page.value = null
}
async function init() {
  try {
    await refresh()
    ready.value = true
  } catch (e) {
    error(e)
  }
}
let off: () => void
onMounted(() => {
  init()
  window.addEventListener('keydown', key)
  off = window.studio!.workspace!.subscribe((e) => {
    if (e.started || e.finished) refresh().catch(error)
  })
})
onBeforeUnmount(() => {
  off?.()
  window.removeEventListener('keydown', key)
})
</script>
<template>
  <main class="ws">
    <div class="ws-top">
      <strong class="ws-brand"><i></i>Deskfolk <small>AI 工作室</small></strong>
      <button :class="{ chosen: !page }" @click="page = null"><Building2 />办公室</button>
      <button
        :class="{ chosen: ['staff', 'employee', 'chat'].includes(page || '') }"
        @click="show('staff')"
      >
        <Users />员工名册 <small>{{ data.staff.length }}</small>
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
    </div>
    <div v-if="!ready" class="ws-center"><button @click="init">加载工作室</button></div>
    <Office v-else ref="office" :key="sceneKey" :paused="!!page" @open="open" />
    <div v-if="ready && !data.staff.length && !page" class="ws-welcome">
      <small>DESKFOLK　/　0 位员工</small>
      <h2>组建你的 AI 团队</h2>
      <p>员工和 AI 接口可分开配置，创建会话时再选择模型。</p>
      <div class="ws-line ws-start">
        <button @click="show('connections')"><Unplug />配置 AI 接口</button>
        <button class="ws-primary" @click="show('employee')">添加第一位员工<ChevronRight /></button>
      </div>
    </div>
    <div
      class="ws-shade"
      :class="{ 'ws-editing': page === 'employee' }"
      v-if="page"
      @click.self="page = null"
    >
      <div
        class="ws-panel"
        :class="{ 'ws-wide': page === 'chat' }"
        role="dialog"
        :aria-label="pages[page]"
      >
        <div class="ws-heading">
          <h2>
            {{
              page === 'chat'
                ? selected?.name + ' · ' + selected?.role
                : page === 'employee' && !selected
                  ? '添加员工'
                  : pages[page]
            }}
          </h2>
          <button v-if="page === 'chat'" @click="show('employee', employee)">
            <Settings2 />配置员工
          </button>
          <button title="关闭" @click="page = null"><X /></button>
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
                {{ s.model || '会话时选模型' }} · {{ s.skills.length }} 项技能 ·
                {{ s.grants.length }} 个工具
              </p>
            </div>
            <button @click="locate(i)"><LocateFixed />定位</button>
            <button @click="show('employee', s.id)">编辑</button>
            <button class="ws-primary" @click="show('chat', s.id)"><MessageSquare />对话</button>
          </div>
        </div>
        <StaffForm
          v-else-if="page === 'employee'"
          :key="employee"
          :employee="selected"
          @done="show('staff')"
        />
        <ServiceManager
          v-else-if="page === 'servers' || page === 'connections'"
          :key="page"
          :servers="page === 'servers'"
        />
        <Skills v-else-if="page === 'skills'" />
        <Chat
          @connect="show('connections')"
          v-else-if="selected"
          :key="selected.id"
          :employee="selected"
        />
      </div>
    </div>
    <div v-if="notice" class="ws-notice" role="status" @click="notice = ''">{{ notice }}</div>
  </main>
</template>
