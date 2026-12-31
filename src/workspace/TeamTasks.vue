<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { call, data, error, toast } from './state'
import { describeGrant } from './categories'
import { labels, memberStage, currentWork } from './teamProgress'
import { FileText, FolderOpen, LocateFixed, UsersRound } from 'lucide-vue-next'
const props = defineProps<{ initialId?: string; initialEmployee?: number }>()
const emit = defineEmits<{ locate: [index: number] }>()
type Client = { id: string; name: string }
type Task = {
  id: string
  client: string
  state: string
  goal: string
  updated: number
}
type Dashboard = {
  clients: Client[]
  tasks: Task[]
  model: string
  pipeState: string
  resources?: {
    source: string
    repo: string
    version: string
    kind: string
    busy: boolean
  }[]
}
type Person = {
  key: string
  role: string
  name: string
  prompt?: string
  employeeId?: number
  model: string
  provider: string
  skillNames: string[]
  toolNames: string[]
}
type Detail = {
  taskId: string
  goal: string
  state: string
  revision: number
  workspace: string | null
  summary: string
  needsApproval: boolean
  fullAccess: boolean
  plan: {
    replacements?: { previous: string; replacement: string }[]
    members: Person[]
    assignments: {
      key: string
      member: string
      instruction: string
      dependsOn?: string[]
    }[]
    installs?: {
      source: string
      stars: number
      repo: string
      version: string
      license: string
      purpose: string
      members: string[]
      tools: string[]
      commands: string[][]
      start: string[]
      reuse: boolean
    }[]
  }
  members: { member: string; temporary: number; employee: number | null }[]
  runs: {
    member: string
    id: number
    name: string
    state: string
    elapsed: number | null
  }[]
  jobs: {
    id: number
    member: string
    job: string
    state: string
    instruction: string
    error: string
    result: string
    files: { id: number; file: string }[]
  }[]
  events: { id: number; kind: string; detail: string }[]
}
const dashboard = ref<Dashboard>({
  clients: [],
  tasks: [],
  model: '',
  pipeState: '连接中',
})
const settings = ref(false)
const selected = ref(props.initialId || '')
const current = ref<Detail>()
const personKey = ref('')
const individual = computed(() =>
  current.value?.plan.members.find((m) => m.key === personKey.value),
)
const deliveries = computed(
  () => current.value?.jobs.filter((j) => j.member === personKey.value).reverse() ?? [],
)
const replacements = computed(
  () => new Map(current.value?.plan.replacements?.map((r) => [r.previous, r.replacement])),
)
const preview = ref<{ id: number; text: string }>()
const body = ref<HTMLElement>()
let previewSerial = 0
async function viewFile(output: number) {
  const ticket = ++previewSerial
  preview.value = undefined
  try {
    const file = await call<{ text: string }>('teamOutput', {
      id: selected.value,
      output,
    })
    if (ticket === previewSerial) preview.value = { id: output, text: file.text }
  } catch (e) {
    if (ticket === previewSerial) error(e)
  }
}
function focusMember(key = '') {
  body.value?.scrollTo(0, 0)
  personKey.value = key
  preview.value = undefined
  previewSerial++
  const latest = deliveries.value.find((j) => j.files.length)?.files[0]
  if (latest) void viewFile(latest.id)
}
const tasks = computed(() => new Map(data.teamTasks.map((t) => [t.id, t])))
const progress = computed(() => tasks.value.get(selected.value))
const members = computed(() => new Map(progress.value?.people.map((p) => [p.key, p])))
function locate(key: string) {
  const index = data.staff.findIndex((s) => s.id === members.value.get(key)?.employee)
  if (index >= 0) emit('locate', index)
}
const dialog = ref<HTMLDialogElement>()
const confirmation = ref<{
  title: string
  subject: string
  message: string
  action: string
  op: string
  params: object
}>()
function confirmAction() {
  const request = confirmation.value
  if (!request || pending.value) return
  dialog.value?.close()
  update(request.op, request.params)
}
const feedback = ref('')
const name = ref('')
type Configs = Record<'codex' | 'dsh' | 'json', string>
const configs = ref<Configs>()
const format = ref<keyof Configs>('json')
const config = computed(() => configs.value?.[format.value] || '')
const pending = ref(false)
const fullAccess = ref(false)
const todo = computed(
  () =>
    dashboard.value.tasks.filter((t) =>
      ['pending_approval', 'review', 'interrupted', 'blocked', 'install_failed'].includes(t.state),
    ).length,
)
let serial = 0
async function load() {
  const version = ++serial
  const id = selected.value
  const [list, detail] = await Promise.all([
    call<Dashboard>('teamDashboard'),
    id ? call<Detail>('teamDetails', { id }) : undefined,
  ])
  if (version !== serial) return
  dashboard.value = list
  const first = !current.value
  current.value = detail
  if (first && props.initialEmployee && id === props.initialId) {
    const member = detail?.members.find((m) => m.employee === props.initialEmployee)
    if (member) focusMember(member.member)
  }
}
function select(id = '') {
  fullAccess.value = false
  focusMember()
  settings.value = false
  selected.value = id
  current.value = undefined
  feedback.value = ''
  load().catch(error)
}
async function update(op: string, params: object = {}) {
  if (pending.value) return
  pending.value = true
  try {
    const res = await call<unknown>(op, params)
    if (op === 'teamPair') {
      configs.value = res as Configs
      format.value = /codex/i.test(name.value)
        ? 'codex'
        : /dsh|deepseek/i.test(name.value)
          ? 'dsh'
          : 'json'
      name.value = ''
    }
    if (op === 'teamRevoke') configs.value = undefined
    feedback.value = ''
    await load()
  } catch (e) {
    error(e)
  } finally {
    pending.value = false
  }
}
function decision(action: string, member?: string) {
  const t = current.value
  if (!t) return
  if (action === 'close') {
    const count = t.members.filter((m) => m.temporary).length
    const review = t.state === 'review'
    const refuse = t.state === 'pending_approval'
    confirmation.value = {
      title: refuse ? '拒绝这次派工？' : review ? '验收并解散团队？' : '结束当前任务？',
      subject: t.goal,
      message: refuse
        ? '本次派工将结束，不会创建员工或安装资源。'
        : (review ? '' : '未完成的分工会停止。') +
          (count ? count + ' 位临时员工将离场。' : '') +
          '本次授权将收回。正式员工、已交付的文件和工作记录会保留。',
      action: refuse ? '确认拒绝' : review ? '确认验收并解散' : '确认结束',
      op: 'teamDecision',
      params: { id: t.taskId, revision: t.revision, action },
    }
    dialog.value?.showModal()
    return
  }
  update('teamDecision', {
    id: t.taskId,
    revision: t.revision,
    action,
    fullAccess: action === 'approve' && fullAccess.value,
    member,
    feedback: feedback.value,
  })
}
function copy() {
  navigator.clipboard
    .writeText(config.value)
    .then(() => toast('配置已复制，请妥善保管客户端凭据'))
    .catch(error)
}
function uninstall(source: string) {
  confirmation.value = {
    title: '卸载这项资源？',
    subject: source,
    message: 'Studio 会移除本地资源及对应配置。',
    action: '确认卸载',
    op: 'teamUninstall',
    params: { source },
  }
  dialog.value?.showModal()
}
let off: (() => void) | undefined
onMounted(() => {
  load().catch(error)
  off = window.studio?.workspace?.subscribe((e) => {
    if (e.team) load().catch(error)
  })
})
onBeforeUnmount(() => off?.())
</script>
<template>
  <div ref="body" class="ws-body team-tasks">
    <dialog
      ref="dialog"
      class="ws-panel team-confirm"
      aria-labelledby="confirm-title"
      @keydown.stop
      @close="confirmation = undefined"
    >
      <template v-if="confirmation">
        <div class="ws-heading">
          <UsersRound />
          <h2 id="confirm-title">{{ confirmation.title }}</h2>
        </div>
        <div class="ws-body">
          <strong>{{ confirmation.subject }}</strong>
          <p>{{ confirmation.message }}</p>
          <div class="ws-line">
            <button autofocus @click="dialog?.close()">取消</button>
            <button class="ws-primary" :disabled="pending" @click="confirmAction">
              {{ confirmation.action }}
            </button>
          </div>
        </div>
      </template>
    </dialog>
    <div class="ws-line">
      <button :class="{ chosen: !settings }" @click="select()">任务列表 · {{ todo }} 待处理</button>
      <button :class="{ chosen: settings }" @click="settings = true">外部接入与默认模型</button>
      <small class="grow">MCP · {{ dashboard.pipeState }}</small>
      <button @click="load().catch(error)">刷新</button>
    </div>
    <template v-if="settings">
      <h3>临时员工的默认模型</h3>
      <select
        aria-label="临时员工的默认模型"
        :value="dashboard.model"
        @change="
          update('teamModel', {
            modelRef: ($event.target as HTMLSelectElement).value,
          })
        "
      >
        <option disabled value="">请先配置并选择 AI 接口与模型</option>
        <optgroup
          v-for="c in data.connections.filter((c) => c.enabled)"
          :key="c.id"
          :label="c.name"
        >
          <option v-for="m in c.models" :key="m" :value="c.id + ':' + m">
            {{ c.name }} · {{ m }}
          </option>
        </optgroup>
      </select>
      <h3>接入本机客户端</h3>
      <p>
        每个客户端使用独立配置。配对后可查看可用能力并申请派工。你在 Studio 确认后员工才会开工。
      </p>
      <form class="ws-line" @submit.prevent="update('teamPair', { name })">
        <input
          v-model.trim="name"
          class="grow"
          placeholder="客户端名称，例如 Codex"
          maxlength="64"
          aria-label="客户端名称"
        />
        <button class="ws-primary" :disabled="pending || !name || !!config">生成连接配置</button>
      </form>
      <section v-if="config">
        <strong>仅显示一次，请立即保存</strong>
        <div class="ws-wrap">
          <button :class="{ chosen: format === 'codex' }" @click="format = 'codex'">
            Codex · TOML
          </button>
          <button :class="{ chosen: format === 'dsh' }" @click="format = 'dsh'">dsh · YAML</button>
          <button :class="{ chosen: format === 'json' }" @click="format = 'json'">
            通用 · JSON
          </button>
        </div>
        <p v-if="format === 'codex'">合并到 Codex 的 config.toml，保留其他 MCP 配置。</p>
        <p v-if="format === 'dsh'">将本条目加入 DeepSeek Harness 当前配置的插件列表。</p>
        <p>
          配置包含访问凭据。请按客户端的 stdio
          格式填写命令、参数和环境变量，不要发到聊天里或提交到仓库。
        </p>
        <textarea aria-label="私密连接配置" readonly :value="config" rows="9"></textarea>
        <div class="ws-line">
          <button @click="copy">复制配置</button
          ><button @click="configs = undefined">我已保存</button>
        </div>
      </section>
      <div v-for="client in dashboard.clients" :key="client.id" class="ws-entry">
        <strong class="grow">{{ client.name }}</strong>
        <button class="danger" @click="update('teamRevoke', { id: client.id })">
          撤销并停止派工
        </button>
      </div>
      <button
        v-if="dashboard.clients.length && dashboard.pipeState !== '在线'"
        @click="update('teamRestart')"
      >
        重启本机连接服务
      </button>
      <template v-if="dashboard.resources?.length">
        <h3>公共资源库</h3>
        <p>团队安装并验证过的资源可跨任务复用。请在技能中心或 MCP 服务中管理配置。</p>
        <div class="ws-entry" v-for="r in dashboard.resources" :key="r.source">
          <div class="grow">
            <strong>{{ r.repo }} · {{ r.kind }}</strong>
            <p>{{ r.source }}</p>
          </div>
          <button class="danger" :disabled="pending || r.busy" @click="uninstall(r.source)">
            {{ r.busy ? '使用中' : '卸载' }}
          </button>
        </div>
      </template>
    </template>
    <template v-else-if="current">
      <div class="ws-line">
        <h3>{{ current.goal }}</h3>
        <b>{{ labels[current.state] }}</b>
      </div>
      <div v-if="progress && !individual" class="team-overview">
        <strong>已交付 {{ progress.done }}/{{ progress.total }}</strong>
        <progress :value="progress.done" :max="progress.total" aria-label="分工完成进度" />
        <p>{{ currentWork(progress) }}</p>
      </div>
      <div class="ws-wrap" v-if="current.jobs.length">
        <button :class="{ chosen: !individual }" @click="focusMember()">任务全貌</button>
        <button
          v-for="m in current.plan.members"
          :key="m.key"
          :class="{ chosen: m.key === personKey }"
          @click="focusMember(m.key)"
        >
          {{ m.name }} · {{ m.role
          }}<span v-if="members.get(m.key)">　{{ memberStage(members.get(m.key)!) }}</span>
        </button>
      </div>
      <section v-if="individual" class="personal-results">
        <div class="ws-line">
          <h3 class="grow">{{ individual.name }} · {{ individual.role }}的成果</h3>
          <button v-if="members.get(personKey)?.employee" @click="locate(personKey)">
            <LocateFixed />定位工位
          </button>
        </div>
        <p v-if="!deliveries.length">尚未分配工作</p>
        <article v-for="j in deliveries" :key="j.id">
          <b
            >{{
              members.get(personKey)?.job === j.job
                ? memberStage(members.get(personKey)!)
                : labels[j.state]
            }}
            · {{ j.job }}</b
          >
          <p v-if="replacements.has(j.job)">
            历史记录 · {{ j.error }} · 已由 {{ replacements.get(j.job) }} 补交
          </p>
          <p v-else-if="j.error" class="danger">{{ j.error }}</p>
          <p v-if="j.result" class="reply">{{ j.result }}</p>
          <p v-else-if="!j.files.length">暂无交付内容</p>
          <div v-for="f in j.files" :key="f.id">
            <div class="ws-line">
              <button :class="{ chosen: preview?.id === f.id }" @click="viewFile(f.id)">
                <FileText />{{ f.file }}
              </button>
              <button
                @click="
                  call('teamOutput', {
                    id: selected,
                    output: f.id,
                    reveal: true,
                  }).catch(error)
                "
              >
                <FolderOpen />在文件夹中显示
              </button>
            </div>
            <pre v-if="preview?.id === f.id">{{ preview.text }}</pre>
          </div>
          <details>
            <summary>分工要求</summary>
            <p>{{ j.instruction }}</p>
          </details>
        </article>
        <details>
          <summary>技能与工具调用记录</summary>
          <p v-for="r in current.runs.filter((r) => r.member === personKey)" :key="r.id">
            {{ r.name }} · {{ r.state }}
            {{ r.elapsed == null ? '' : r.elapsed + ' ms' }}
          </p>
        </details>
      </section>
      <template v-else>
        <p>
          任务 {{ current.taskId }} ·
          {{ dashboard.tasks.find((t) => t.id === current?.taskId)?.client }}
        </p>
        <section>
          <strong>{{
            current.workspace ? '授权范围 · 读取、新建和修改项目文件' : '普通任务 · 无项目文件权限'
          }}</strong>
          <p v-if="current.workspace">{{ current.workspace }}</p>
          <p>停止或结束任务不会撤销已写入的文件。技能脚本仍需单独确认。</p>
          <template
            v-if="
              current.plan.members.some((m) => m.toolNames.length) ||
              current.plan.installs?.some((r) => r.tools.length)
            "
          >
            <label
              class="access"
              v-if="
                current.needsApproval ||
                ['pending_approval', 'interrupted', 'install_failed'].includes(current.state)
              "
            >
              <input type="checkbox" v-model="fullAccess" :disabled="pending" />
              本任务完全访问 · MCP
            </label>
            <div v-else-if="current.fullAccess" class="ws-line">
              <b>本任务完全访问 · MCP</b>
              <button :disabled="pending" @click="decision('restrict')">恢复逐次确认</button>
            </div>
            <b v-else-if="current.state !== 'closed'">MCP · 按工具权限确认</b>
            <p v-if="current.state !== 'closed'">
              完全访问会自动允许各岗位已分配的 MCP
              工具，包括写入、删除和外部请求。第三方服务可能访问项目以外的资源。停止、结束任务或退出
              Studio 后失效。
            </p>
          </template>
        </section>
        <section v-if="current.plan.installs?.length">
          <h3>本次安装清单</h3>
          <p class="danger">
            授权即同意下载、安装并启动清单中的程序。第三方程序使用你的系统权限，可能访问项目以外的内容。仅批准可信来源。
          </p>
          <article v-for="r in current.plan.installs" :key="r.source">
            <strong>{{ r.repo }}　★ {{ r.stars }} · {{ r.license }}</strong>
            <p>{{ r.source }} · {{ r.version }}</p>
            <p>
              {{ r.purpose }} · {{ r.members.join('、') }} ·
              {{ r.tools.map(describeGrant).join('、') }}
            </p>
            <p v-if="r.reuse">复用已安装资源</p>
            <pre v-for="cmd in r.commands" :key="cmd.join(' ')">{{ JSON.stringify(cmd) }}</pre>
            <pre v-if="r.start.length">启动 {{ JSON.stringify(r.start) }}</pre>
          </article>
          <p v-if="current.state === 'install_failed'" class="danger">
            {{ current.events[0]?.detail }}
          </p>
        </section>
        <template v-if="current.summary"
          ><h3>外部 AI 汇总</h3>
          <pre>{{ current.summary }}</pre>
        </template>
        <h3>团队与分工</h3>
        <section v-for="m in current.plan.members" :key="m.key">
          <div class="ws-line">
            <strong>{{ m.name }} · {{ m.role }}</strong>
            <small>{{ m.provider }} / {{ m.model }}</small>
            <button v-if="members.get(m.key)?.employee" @click="locate(m.key)">
              <LocateFixed />定位工位
            </button>
            <button
              v-if="
                current.state !== 'closed' &&
                current.members.some((x) => x.member === m.key && x.temporary)
              "
              @click="decision('promote', m.key)"
            >
              转为正式员工
            </button>
          </div>
          <div
            v-for="person in progress?.people.filter((p) => p.key === m.key && p.employee)"
            :key="person.key"
            class="team-overview"
          >
            <b>{{ memberStage(person) }} · {{ person.done }}/{{ person.total }}</b>
            <progress
              v-if="person.total"
              :value="person.done"
              :max="person.total"
              :aria-label="m.role + '交付进度'"
            />
          </div>
          <p v-if="m.prompt">{{ m.prompt }}</p>
          <p>
            技能与工具 ·
            {{ [...m.skillNames, ...m.toolNames.map(describeGrant)].join('、') || '无' }}
          </p>
          <details v-if="current.runs.some((r) => r.member === m.key)">
            <summary>技能与工具调用记录</summary>
            <p v-for="r in current.runs.filter((r) => r.member === m.key)" :key="r.id">
              {{ r.name }} · {{ r.state }}
              {{ r.elapsed == null ? '' : r.elapsed + ' ms' }}
            </p>
          </details>
          <template v-if="!current.jobs.length">
            <p v-for="a in current.plan.assignments.filter((a) => a.member === m.key)" :key="a.key">
              {{ a.key }} · {{ a.instruction }}
              {{ a.dependsOn?.length ? ' · 等待 ' + a.dependsOn.join('、') : '' }}
            </p>
          </template>
          <article v-for="j in current.jobs.filter((j) => j.member === m.key)" :key="j.id">
            <b
              >{{
                j.state === 'queued' &&
                members.get(m.key)?.job === j.job &&
                members.get(m.key)?.waitingFor.length
                  ? '等待上游'
                  : labels[j.state]
              }}
              · {{ j.job }}</b
            >
            <p>{{ j.instruction }}</p>
            <p v-if="replacements.has(j.job)">
              历史记录 · {{ j.error }} · 已由 {{ replacements.get(j.job) }} 补交
            </p>
            <p v-else-if="j.error" class="danger">{{ j.error }}</p>
            <button v-if="j.result || j.files.length" @click="focusMember(m.key)">
              <FileText />查看成果 {{ j.files.map((f) => f.file).join('、') }}
            </button>
          </article>
        </section>
        <details>
          <summary>最近的任务记录</summary>
          <p v-for="e in current.events" :key="e.id">
            {{ labels[e.kind] || e.kind }}　{{ e.detail }}
          </p>
        </details>
        <textarea
          v-if="current.state === 'review'"
          v-model.trim="feedback"
          placeholder="需要返工时，在这里填写修改意见"
          aria-label="返工意见"
        ></textarea>
        <div v-if="current.state !== 'closed'" class="ws-foot">
          <button
            v-if="
              current.needsApproval ||
              ['pending_approval', 'interrupted', 'install_failed'].includes(current.state)
            "
            :disabled="pending"
            class="ws-primary"
            @click="decision('approve')"
          >
            {{
              current.needsApproval || current.state === 'interrupted'
                ? '已核实，重新授权'
                : current.plan.installs?.length
                  ? '批准清单并授权任务'
                  : '授权本次任务'
            }}
          </button>
          <button
            v-if="['running', 'installing'].includes(current.state)"
            :disabled="pending"
            @click="decision('stop')"
          >
            停止工作
          </button>
          <button
            v-if="current.state === 'review'"
            :disabled="pending || !feedback"
            @click="decision('rework')"
          >
            要求返工
          </button>
          <button
            :disabled="pending"
            :class="current.state === 'review' ? 'ws-primary' : 'danger'"
            @click="decision('close')"
          >
            {{
              current.state === 'pending_approval'
                ? '拒绝并结束'
                : current.state === 'review'
                  ? '验收并解散团队'
                  : '结束任务'
            }}
          </button>
        </div>
      </template>
    </template>
    <template v-else>
      <div v-if="!dashboard.tasks.length" class="ws-empty">
        <h3>还没有团队任务</h3>
        <p>连接 Codex 或其他 MCP 客户端后，可以在这里审批分工、查看成果和验收。</p>
        <button class="ws-primary" @click="settings = true">配置外部接入</button>
      </div>
      <button v-for="t in dashboard.tasks" :key="t.id" class="ws-entry row" @click="select(t.id)">
        <span class="grow"
          ><strong>{{ t.goal }}</strong>
          <small v-if="tasks.has(t.id)"
            >已交付 {{ tasks.get(t.id)?.done }}/{{ tasks.get(t.id)?.total }}　{{
              currentWork(tasks.get(t.id)!)
            }}</small
          >
          <small>{{ t.client }} · {{ new Date(t.updated).toLocaleString() }}</small></span
        >
        <b>{{ labels[t.state] }}</b>
      </button>
    </template>
  </div>
</template>
<style scoped>
.access {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  color: var(--aqua);
  font-weight: bold;
}
.access input[type='checkbox'] {
  width: 18px;
  height: 18px;
  margin: 0;
  accent-color: var(--action);
}
.personal-results .reply {
  white-space: pre-wrap;
}
.personal-results details {
  margin-top: 14px;
}
.personal-results .ws-line {
  flex-wrap: wrap;
}
.personal-results button {
  white-space: normal;
  overflow-wrap: anywhere;
}
.personal-results pre {
  user-select: text;
}
.team-confirm:not([open]) {
  display: none;
}
.team-confirm[open] {
  margin: auto;
  width: min(450px, 90vw);
  padding: 0;
  color: var(--ink);
}
.team-confirm::backdrop {
  background: var(--shadow);
  backdrop-filter: blur(4px);
}
.team-confirm strong {
  overflow-wrap: anywhere;
}
.team-confirm .ws-line {
  justify-content: flex-end;
}
.team-confirm .ws-heading svg {
  color: var(--aqua);
  width: 22px;
  height: 22px;
}
.team-overview {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  color: var(--aqua);
  margin: 8px 0;
}
.team-overview progress {
  flex: 1;
  height: 7px;
  accent-color: var(--action);
}
.team-overview p {
  flex-basis: 100%;
  margin: 0;
}
.team-tasks .row .grow {
  min-width: 0;
  overflow-wrap: anywhere;
}
.team-tasks b {
  color: var(--aqua);
  font-size: 13px;
}
.team-tasks section,
.team-tasks pre {
  background: var(--field);
  border: 1px solid var(--stroke);
  border-radius: 12px;
  padding: 15px;
  overflow-wrap: anywhere;
}
.team-tasks pre,
.team-tasks .row {
  text-align: left;
  white-space: pre-wrap;
}
.team-tasks pre {
  font-size: 14px;
  line-height: 1.6;
  max-height: 360px;
  overflow: auto;
}
.team-tasks textarea {
  width: 100%;
  margin: 10px 0;
}
.team-tasks .row small {
  display: block;
  margin-top: 5px;
}
.team-tasks article {
  border-top: 1px solid var(--stroke);
  padding-top: 10px;
  margin-top: 12px;
}
.team-tasks summary {
  cursor: pointer;
  color: var(--aqua);
  font-size: 14px;
}
.team-tasks .ws-foot {
  justify-content: flex-end;
}
</style>
