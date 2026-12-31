<script setup lang="ts">
import { computed, ref, nextTick, onMounted, onBeforeUnmount } from 'vue'
import EffortSelect from './EffortSelect.vue'
import MessageBody from './MessageBody.vue'
import {
  Plus,
  Send,
  Square,
  FolderOpen,
  Trash2,
  Pencil,
  RotateCcw,
  Copy,
  Wrench,
} from 'lucide-vue-next'
import {
  data,
  call,
  refresh,
  error,
  toast,
  type ToolRun,
  type Employee,
  type Message,
  type Thread,
} from './state'
const emit = defineEmits<{ connect: [] }>()
const props = defineProps<{ employee: Employee }>()
const threads = computed(() => data.threads.filter((t) => t.employee === props.employee.id))
const groups = computed(() =>
  [...new Set([null, ...threads.value.map((t) => t.project)])].map((project) => ({
    project,
    name: threads.value.find((t) => t.project === project)?.directory || '普通对话',
    threads: threads.value.filter((t) => t.project === project),
  })),
)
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
const input = ref(''),
  stream = ref(''),
  event = ref(''),
  list = ref<HTMLDivElement>()
const connection = ref(props.employee.connection),
  model = ref(props.employee.model)
const enabled = computed(() => data.connections.filter((c) => c.enabled))
const source = computed(() => enabled.value.find((c) => c.id === connection.value))
const models = computed(() => source.value?.models || [])
const intensity = ref('')
const savingEffort = ref(false)
function resetEffort() {
  const p = props.employee
  const own = p.connection === connection.value && p.model === model.value
  intensity.value = (own && p.effort) || source.value?.preferences[model.value]?.effort || ''
}
function switchConnection() {
  model.value = models.value[0] || ''
  resetEffort()
}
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
const canSend = computed(
  () => !!modelInfo.value?.enabled && modelInfo.value.models.includes(current.value?.model || ''),
)
const creating = ref(false),
  project = ref<number | null>(null),
  ticket = ref(''),
  directory = ref(''),
  context = ref(''),
  waiting = ref(false)
const active = computed(() => !!current.value && data.busy.includes(current.value.id))
const selected = ref<number[]>([])
const modelInfo = computed(() => data.connections.find((c) => c.id === current.value?.connection))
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
    if (current.value?.id !== id) input.value = ''
    current.value = r.thread
    messages.value = r.messages
    runs.value = r.runs
    more.value = r.more
    stream.value = r.answer
    event.value = r.progress
    replyId.value = r.messages.find((m) => m.state === 'running')?.id || 0
    creating.value = false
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
  loading.value = false
  creating.value = true
  context.value = ''
  selected.value = []
  connection.value = enabled.value.some((c) => c.id === props.employee.connection)
    ? props.employee.connection
    : null
  model.value = connection.value ? props.employee.model : ''
  resetEffort()
  project.value = null
  directory.value = ''
  ticket.value = ''
}
async function choose() {
  try {
    const item = await call<{ key: string; directory: string } | null>('choose')
    if (!item) return
    ticket.value = item.key
    directory.value = item.directory
    project.value = null
  } catch (e) {
    error(e)
  }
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
async function create() {
  waiting.value = true
  try {
    const id = await call<number>('createThread', {
      employee: props.employee.id,
      project: project.value,
      ticket: ticket.value,
      connection: connection.value,
      model: model.value,
      effort: intensity.value,
      context: directory.value ? context.value : '',
    })
    await open(id)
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
    current.value = undefined
    messages.value = []
    await refresh()
    if (threads.value.length) await open(threads.value[0].id)
    else compose()
  } catch (e) {
    error(e)
  }
}
const title = ref('')
function viewThread(id: number) {
  title.value = ''
  open(id)
}
function selectProject(item?: { id: number; path: string }) {
  project.value = item?.id ?? null
  directory.value = item?.path || ''
  ticket.value = ''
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
    !current.value
  )
    return
  const id = current.value.id,
    text = input.value.trim()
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
    if (retry && current.value?.id === id && !creating.value) await open(id)
  } finally {
    await refresh()
    if (current.value?.id === id && !creating.value && messages.value.some((m) => m.id === -1))
      await open(id)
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
  if (e.finished && !creating.value) open(e.id)
})
onBeforeUnmount(off)
onMounted(() => (threads.value.length ? open(threads.value[0].id) : compose()))
</script>
<template>
  <div class="ws-chat">
    <div class="ws-history">
      <button class="ws-primary" @click="compose"><Plus />新建会话</button>
      <div v-for="g in groups" :key="String(g.project)">
        <button
          class="ws-group"
          :disabled="!g.threads.length"
          :title="g.name"
          @click="open(g.threads[0].id)"
        >
          {{ g.name.split(/[\\/]/).pop() }}
        </button>
        <button
          v-for="t in g.threads"
          :key="t.id"
          :class="{ chosen: !creating && t.id === current?.id }"
          @click="viewThread(t.id)"
        >
          {{ data.busy.includes(t.id) ? '● ' : '' }}{{ t.title }}
        </button>
      </div>
    </div>
    <div v-if="loading && !current" class="ws-empty">正在加载会话…</div>
    <div class="ws-body" v-else-if="creating">
      <h3>新建会话</h3>
      <div v-if="!enabled.length" class="ws-line">
        <p>当前没有可用的 AI 接口。可在接口管理中添加、导入或启用。</p>
        <button class="ws-primary" @click="emit('connect')">配置 AI 接口</button>
      </div>
      <p v-else-if="!props.employee.connection">请选择本次会话使用的接口，不会更改员工设置。</p>
      <div v-if="enabled.length" class="ws-grid">
        <label
          >接口<select v-model="connection" @change="switchConnection">
            <option :value="null" disabled>选择 AI 接口</option>
            <option v-for="c in enabled" :value="c.id" :key="c.id">
              {{ c.name }}
            </option>
          </select></label
        >
        <label
          >模型<select @change="resetEffort" v-model="model" :disabled="!connection">
            <option v-if="!connection" value="">请先选择接口</option>
            <option v-for="m in models" :key="m">{{ m }}</option>
          </select></label
        >
      </div>
      <div class="ws-line" v-if="source && model">
        <small>本次会话推理档位</small>
        <EffortSelect
          label="本次会话推理档位"
          v-model="intensity"
          :url="source.url"
          :kind="source.kind"
          :info="source.preferences[model]"
        />
      </div>
      <div class="ws-wrap">
        <button :class="{ chosen: !directory }" @click="selectProject()">普通对话</button>
        <button
          v-for="p in data.projects"
          :key="p.id"
          :class="{ chosen: project === p.id }"
          :title="p.path"
          @click="selectProject(p)"
        >
          {{ p.path.split(/[\\/]/).pop() }}
        </button>
        <button @click="choose"><FolderOpen />选择项目目录</button>
      </div>
      <template v-if="directory">
        <p>允许员工读取该项目中的资料并发送给所选模型，写入前单独确认。</p>
        <small>{{ directory }}</small>
        <template v-if="current && !current.directory && messages.length && !active">
          <div class="ws-line">
            <strong>从「{{ current.title }}」带入上下文</strong
            ><button :disabled="waiting" @click="summary">用原模型生成摘要</button>
          </div>
          <details>
            <summary>选择消息 · {{ selected.length }}</summary>
            <button v-if="more" :disabled="paging" @click="older">加载更早的消息</button>
            <label
              class="ws-choice"
              v-for="m in messages.filter((m) => m.state === 'done')"
              :key="m.id"
              ><input type="checkbox" v-model="selected" :value="m.id" @change="transfer" />{{
                m.content.slice(0, 160)
              }}</label
            >
          </details>
        </template>
        <label
          >带入内容预览 · 可编辑<textarea
            v-model="context"
            rows="5"
            placeholder="留空则不带入历史"
          ></textarea>
        </label>
      </template>
      <p v-else>普通对话不会读取本机项目。若需带入当前对话的消息，请先选择项目目录。</p>
      <div class="ws-foot">
        <button v-if="current" @click="creating = false">取消</button
        ><button
          class="ws-primary"
          :disabled="waiting || !connection || !models.includes(model)"
          @click="create"
        >
          {{ waiting ? '处理中…' : '创建会话' }}
        </button>
      </div>
    </div>
    <div class="ws-thread" v-else-if="current">
      <div class="ws-line">
        <div class="grow">
          <strong>{{ modelInfo?.name || current.connection_name }} · {{ current.model }}</strong>
          <p>{{ current.directory || '普通对话' }}</p>
        </div>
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
        <button title="重命名" @click="title = current.title"><Pencil /></button
        ><button class="danger" title="删除会话" :disabled="active" @click="remove">
          <Trash2 />
        </button>
      </div>
      <div class="ws-line" v-if="title">
        <input v-model="title" @keyup.enter="rename" /><button @click="rename">确认</button
        ><button @click="title = ''">取消</button>
      </div>
      <div class="ws-scroll" ref="list">
        <button v-if="more" class="ws-older" :disabled="paging" @click="older">
          {{ paging ? '正在加载…' : '加载更早的消息' }}
        </button>
        <p v-if="current.summarized_through" class="ws-context">
          较早的对话已生成上下文摘要，原文仍可查看。
        </p>
        <div class="ws-empty" v-if="!messages.length && !active">
          向{{ employee.name }}交代第一项任务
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
      <p v-if="!canSend" class="danger">
        {{
          !current.connection
            ? '原接口已移除或变更'
            : !modelInfo?.enabled
              ? '该接口已停用'
              : '原模型已移除'
        }}，历史记录仍可查看。请新建会话或恢复原配置。
      </p>
      <div class="ws-line">
        <textarea
          v-model="input"
          rows="3"
          placeholder="输入消息，Ctrl + Enter 发送"
          @keydown.ctrl.enter.prevent="send()"
        ></textarea>
        <button v-if="active" @click="call('stop', { id: current.id }).catch(error)">
          <Square />停止</button
        ><button
          v-else
          class="ws-primary"
          :disabled="loading || savingEffort || !input.trim() || !canSend"
          @click="send()"
        >
          <Send />发送
        </button>
      </div>
    </div>
  </div>
</template>
