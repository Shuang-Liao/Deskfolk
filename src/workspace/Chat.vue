<script lang="ts">
// Drafts are local to this window and never shared between employee/project pairs.
const drafts = new Map<string, string>()
</script>
<script setup lang="ts">
import { computed, ref, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useCodexModels } from './codexModels'
import EffortSelect from './EffortSelect.vue'
import MessageBody from './MessageBody.vue'
import {
  Plus,
  Send,
  Square,
  FolderOpen,
  History,
  ArrowRightLeft,
  Trash2,
  Pencil,
  RotateCcw,
  Copy,
  Wrench,
} from 'lucide-vue-next'
import {
  data,
  projectName,
  call,
  refresh,
  error,
  toast,
  type ToolRun,
  type Employee,
  type Message,
  type Thread,
} from './state'
const emit = defineEmits<{ configure: []; connect: []; projects: [] }>()
const props = defineProps<{ employee: Employee }>()
const threads = computed(() => data.threads.filter((t) => t.employee === props.employee.id))
const override = ref<number | null | 'global'>('global')
const project = computed(() => (override.value === 'global' ? data.activeProject : override.value))
const projectInfo = computed(() => data.projects.find((p) => p.id === project.value))
const globalProject = computed(() => data.projects.find((p) => p.id === data.activeProject))
const historyOpen = ref(false)
const archived = computed(() => project.value !== null && !projectInfo.value)
const projectLabel = (path?: string | null) => (path ? projectName(path) : '普通对话')
const current = ref<Thread>(),
  messages = ref<Message[]>([]),
  runs = ref<ToolRun[]>([])
type HistoryPage = { messages: Message[]; runs: ToolRun[]; more: boolean }
const more = ref(false),
  paging = ref(false),
  loading = ref(false)
const replyId = ref(0)
const activeRuns = computed(() => runs.value.filter((r) => r.message === replyId.value))
async function copyAnswer(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast('已复制回答')
  } catch {
    toast('复制失败，请选中文字复制')
  }
}
async function older() {
  if (!current.value || !messages.value.length || paging.value) return
  const turn = serial
  paging.value = true
  try {
    const page = await call<HistoryPage>('history', {
      id: current.value.id,
      before: messages.value[0].id,
    })
    if (turn !== serial) return
    const height = list.value?.scrollHeight || 0
    messages.value.unshift(...page.messages)
    runs.value.unshift(...page.runs)
    more.value = page.more
    await nextTick()
    if (list.value) list.value.scrollTop += list.value.scrollHeight - height
  } catch (e) {
    error(e)
  } finally {
    paging.value = false
  }
}
const stream = ref(''),
  event = ref(''),
  list = ref<HTMLDivElement>()
const key = computed(() =>
  [props.employee.id, project.value ?? 'plain', current.value?.id ?? 'new'].join('/'),
)
const draft = ref('')
const input = computed({
  get: () => draft.value,
  set: (value: string) => {
    draft.value = value
    if (value) drafts.set(key.value, value)
    else drafts.delete(key.value)
  },
})
const source = computed(() =>
  data.connections.find((c) => c.enabled && c.id === props.employee.connection),
)
useCodexModels(source)
const savingEffort = ref(false)
async function changeEffort(value?: string) {
  const thread = current.value
  if (!thread || active.value || savingEffort.value) return
  savingEffort.value = true
  try {
    thread.effort = await call<string>('setEffort', { id: thread.id, effort: value || '' })
    await refresh()
  } catch (e) {
    error(e)
  } finally {
    savingEffort.value = false
  }
}
const waiting = ref(false)
const active = computed(() => !!current.value && data.busy.includes(current.value.id))
const modelInfo = computed(() =>
  current.value ? data.connections.find((c) => c.id === current.value?.connection) : source.value,
)
const model = computed(() => current.value?.model ?? props.employee.model)
const canSend = computed(
  () =>
    !archived.value && !!modelInfo.value?.enabled && modelInfo.value.models.includes(model.value),
)
const title = ref('')
const transferTo = ref<number | null>(null)
const context = ref('')
const selected = ref<number[]>([])
function resetOptions() {
  title.value = ''
  transferTo.value = null
  context.value = ''
  selected.value = []
  historyOpen.value = false
}
const scroll = () =>
  nextTick(() => {
    if (list.value) list.value.scrollTop = list.value.scrollHeight
  })
let serial = 0
async function open(id: number) {
  const turn = ++serial
  loading.value = true
  try {
    const r = await call<HistoryPage & { thread: Thread; answer: string; progress: string }>(
      'select',
      { id },
    )
    if (turn !== serial) return
    if (r.thread.employee !== props.employee.id || r.thread.project !== project.value) return
    const changed = current.value?.id !== id
    current.value = r.thread
    messages.value = r.messages
    runs.value = r.runs
    more.value = r.more
    stream.value = r.answer
    event.value = r.progress
    replyId.value = r.messages.find((m) => m.state === 'running')?.id || 0
    if (changed) draft.value = drafts.get(key.value) || ''
    await refresh()
    scroll()
  } catch (e) {
    error(e)
  } finally {
    if (turn === serial) loading.value = false
  }
}
function compose() {
  serial++
  resetOptions()
  current.value = undefined
  loading.value = false
  messages.value = []
  runs.value = []
  more.value = false
  event.value = stream.value = ''
  draft.value = drafts.get(key.value) || ''
}
function resume() {
  compose()
  const existing = threads.value.find(
    (t) =>
      t.project === project.value &&
      (!props.employee.connection ||
        (t.connection === props.employee.connection && t.model === props.employee.model)),
  )
  if (existing) return open(existing.id)
}
function restoreGlobal() {
  override.value = 'global'
  resume()
}
function switchProject(e: Event) {
  const value = (e.target as HTMLSelectElement).value
  override.value = value === 'global' ? 'global' : value === 'plain' ? null : Number(value)
  resume()
}
function viewThread(t: Thread) {
  if (t.project !== project.value)
    override.value = t.project === data.activeProject ? 'global' : t.project
  compose()
  open(t.id)
}
function transfer() {
  context.value = messages.value
    .filter((m) => selected.value.includes(m.id))
    .map((m) => (m.role === 'user' ? '我' : '员工') + '：' + m.content)
    .join('\n\n')
}
async function summary() {
  waiting.value = true
  try {
    context.value = await call<string>('summary', { id: current.value?.id })
  } catch (e) {
    error(e)
  } finally {
    waiting.value = false
  }
}
async function create(destination = project.value, background = '') {
  const id = await call<number>('createThread', {
    employee: props.employee.id,
    project: destination,
    connection: props.employee.connection,
    model: props.employee.model,
    context: background,
  })
  if (destination !== project.value)
    override.value = destination === data.activeProject ? 'global' : destination
  resetOptions()
  await open(id)
  return id
}
async function importContext() {
  if (!transferTo.value || !context.value.trim() || waiting.value) return
  waiting.value = true
  try {
    await create(transferTo.value, context.value)
  } catch (e) {
    error(e)
  } finally {
    waiting.value = false
  }
}
async function remove() {
  if (!current.value || !confirm('删除此会话及其本地历史？')) return
  try {
    await call('remove', { type: 'thread', id: current.value.id })
    drafts.delete(key.value)
    await refresh()
    await resume()
  } catch (e) {
    error(e)
  }
}
async function rename() {
  try {
    await call('rename', { id: current.value?.id, title: title.value })
    await open(current.value!.id)
    title.value = ''
  } catch (e) {
    error(e)
  }
}
async function send(retry?: number) {
  if (
    !canSend.value ||
    savingEffort.value ||
    (!retry && !input.value.trim()) ||
    active.value ||
    loading.value ||
    waiting.value
  )
    return
  const text = input.value.trim()
  if (!current.value) {
    const previous = key.value
    waiting.value = true
    try {
      const created = await create()
      if ((current.value as Thread | undefined)?.id !== created) return
      drafts.delete(previous)
    } catch (e) {
      error(e)
      return
    } finally {
      waiting.value = false
    }
  }
  const id = current.value!.id
  data.busy.push(id)
  if (!retry) input.value = ''
  replyId.value = 0
  stream.value = ''
  event.value = ''
  if (!retry) messages.value.push({ id: -1, content: text, role: 'user', state: 'done' })
  scroll()
  try {
    await call('send', { id, text, retry })
  } catch (e) {
    error(e)
    if (current.value?.id === id) {
      if (!retry && !input.value) input.value = text
      await open(id)
    }
  } finally {
    await refresh()
    if (current.value?.id === id && messages.value.some((m) => m.id === -1)) await open(id)
  }
}
const off = window.studio!.workspace!.subscribe((e) => {
  if (current.value?.id !== e.id) return
  if (e.started) replyId.value = e.reply
  if (replyId.value && e.reply !== replyId.value) return
  if (e.progress) event.value = e.progress
  if (e.run) {
    const i = runs.value.findIndex((r) => r.id === e.run!.id)
    if (i < 0) runs.value.push(e.run)
    else runs.value[i] = e.run
    scroll()
  }
  if (e.answer !== undefined) {
    stream.value = e.answer
    scroll()
  }
  if (e.finished) open(e.id)
})
onBeforeUnmount(() => {
  serial++
  off()
})
onMounted(resume)
</script>
<template>
  <section class="ws ws-chat" aria-label="员工对话">
    <div class="ws-thread">
      <div class="ws-line project-line">
        <button title="项目管理" aria-label="打开项目管理" @click="emit('projects')">
          <FolderOpen />
        </button>
        <select
          class="grow"
          aria-label="本次对话项目"
          :title="projectInfo?.path || '普通对话'"
          :value="override === null ? 'plain' : override"
          :disabled="waiting || loading"
          @change="switchProject"
        >
          <option value="global">跟随全局 · {{ projectLabel(globalProject?.path) }}</option>
          <option v-if="archived" :value="project">
            已移除 · {{ projectLabel(current?.directory) }}
          </option>
          <option value="plain">临时 · 普通对话</option>
          <option v-for="p in data.projects" :key="p.id" :value="p.id" :title="p.path">
            临时 · {{ projectName(p.path) }}
          </option>
        </select>
        <button
          :class="{ chosen: historyOpen }"
          :aria-expanded="historyOpen"
          :disabled="waiting || loading"
          @click="historyOpen = !historyOpen"
        >
          <History />会话
        </button>
        <button
          title="新建会话"
          aria-label="新建会话"
          :disabled="waiting || loading || archived"
          @click="compose"
        >
          <Plus />
        </button>
      </div>
      <small v-if="override !== 'global' && !archived" class="override"
        >仅本次互动使用，关闭后恢复全局项目
        <button @click="restoreGlobal" :disabled="waiting || loading">恢复全局</button></small
      >
      <div v-if="historyOpen" class="ws-history">
        <small v-if="!threads.length">暂无会话记录</small>
        <button
          v-for="t in threads"
          :key="t.id"
          :title="t.directory || '普通对话'"
          :class="{ chosen: t.id === current?.id }"
          @click="viewThread(t)"
        >
          {{ data.busy.includes(t.id) ? '● ' : '' }}{{ projectLabel(t.directory) }} · {{ t.title }}
        </button>
      </div>
      <div v-if="historyOpen && current" class="ws-line settings">
        <EffortSelect
          v-if="modelInfo && canSend"
          label="会话推理档位"
          :model-value="current.effort"
          :url="modelInfo.url"
          :kind="modelInfo.kind"
          :info="modelInfo.preferences[current.model]"
          :disabled="active || savingEffort"
          @update:model-value="changeEffort"
        />
        <button title="重命名" @click="title = current.title"><Pencil /></button>
        <button class="danger" title="删除会话" :disabled="active" @click="remove">
          <Trash2 />
        </button>
      </div>
      <details
        v-if="
          historyOpen &&
          current &&
          !current.project &&
          !active &&
          messages.length &&
          data.projects.length &&
          source
        "
        class="carry"
      >
        <summary>带入新项目会话</summary>
        <select v-model="transferTo" aria-label="带入目标项目">
          <option :value="null">选择目标项目</option>
          <option v-for="p in data.projects" :key="p.id" :value="p.id">
            {{ projectName(p.path) }}
          </option>
        </select>
        <button :disabled="waiting" @click="summary">用原模型生成摘要</button>
        <button v-if="more" :disabled="paging" @click="older">加载更早的消息</button>
        <label
          class="ws-choice"
          v-for="m in messages.filter((m) => m.state === 'done')"
          :key="m.id"
        >
          <input type="checkbox" v-model="selected" :value="m.id" @change="transfer" />{{
            m.content.slice(0, 160)
          }}
        </label>
        <textarea v-model="context" placeholder="带入内容预览 · 可编辑"></textarea>
        <button :disabled="waiting || !transferTo || !context.trim()" @click="importContext">
          <ArrowRightLeft />确认带入
        </button>
      </details>
      <div class="ws-line" v-if="title">
        <input v-model="title" @keyup.enter="rename" /><button @click="rename">确认</button
        ><button @click="title = ''">取消</button>
      </div>
      <div class="ws-scroll" ref="list">
        <button v-if="more" class="ws-older" :disabled="paging" @click="older">
          {{ paging ? '正在加载…' : '加载更早的消息' }}
        </button>
        <p v-if="current?.summarized_through" class="ws-context">
          较早的对话已生成上下文摘要，原文仍可查看。
        </p>
        <div class="ws-empty" v-if="!messages.length && !active && canSend">
          {{ loading ? '正在加载会话…' : '直接向' + employee.name + '提问' }}
        </div>
        <template v-for="(m, i) in messages" :key="m.id">
          <template v-if="m.state !== 'running'">
            <div class="ws-run" v-for="r in runs.filter((r) => r.message === m.id)" :key="r.id">
              <Wrench />{{ r.name
              }}<small
                >{{ r.state }}
                {{ r.elapsed != null ? (r.elapsed / 1000).toFixed(1) + ' 秒' : '' }}</small
              >
            </div>
            <div v-if="m.role === 'user'" class="ws-bubble user">{{ m.content }}</div>
            <details v-else-if="m.state === 'superseded'">
              <summary>查看先前的回答</summary>
              <MessageBody :text="m.content" />
            </details>
            <template v-else>
              <div class="ws-bubble" :class="m.state"><MessageBody :text="m.content" /></div>
              <div class="ws-reply-actions">
                <small
                  v-if="m.tokens"
                  :title="'输入 ' + m.tokens.input + ' · 输出 ' + m.tokens.output"
                  >{{ m.tokens.total.toLocaleString() }} tokens</small
                >
                <button @click="copyAnswer(m.content)" title="复制回答"><Copy /></button>
                <button
                  v-if="i === messages.length - 1 && !active"
                  :disabled="!canSend || loading || savingEffort"
                  @click="send(m.id)"
                >
                  <RotateCcw />{{ m.state === 'done' ? '重新生成' : '重试' }}
                </button>
              </div>
            </template>
          </template>
        </template>
        <template v-if="active">
          <div class="ws-run" v-for="r in activeRuns" :key="r.id">
            <Wrench />{{ r.name }}<small>{{ r.state }}</small>
          </div>
          <div class="ws-bubble" aria-live="polite">
            <MessageBody v-if="stream" :text="stream" /><span v-else class="ws-thinking">{{
              event || '正在思考…'
            }}</span>
          </div>
        </template>
      </div>
      <div v-if="!canSend && !loading" class="ws-line setup">
        <small v-if="archived">项目已移除。重新导入原目录后可继续。</small>
        <small v-else-if="current">原接口或模型不可用，记录只读。请新建会话。</small>
        <small v-else>先为{{ employee.name }}配置接口和模型，草稿会保留。</small>
        <button
          v-if="!archived && !current"
          class="ws-primary"
          @click="data.connections.some((c) => c.enabled) ? emit('configure') : emit('connect')"
        >
          {{ data.connections.some((c) => c.enabled) ? '配置 AI' : '添加接口' }}
        </button>
      </div>
      <small v-else-if="canSend" class="desk-model"
        >{{ modelInfo?.name }} ·
        {{ model === 'default' && modelInfo?.kind === 'codex' ? '跟随本机默认模型' : model }}</small
      >
      <div class="ws-line composer">
        <textarea
          v-model="input"
          rows="2"
          aria-label="消息"
          :disabled="loading || waiting || archived"
          :placeholder="'问问' + employee.name + '…  Ctrl + Enter 发送'"
          @keydown.ctrl.enter.prevent="send()"
        ></textarea>
        <button v-if="active && current" @click="call('stop', { id: current.id }).catch(error)">
          <Square />停止</button
        ><button
          v-else
          class="ws-primary"
          :disabled="loading || waiting || savingEffort || !input.trim() || !canSend"
          @click="send()"
        >
          <Send />发送
        </button>
      </div>
    </div>
  </section>
</template>
