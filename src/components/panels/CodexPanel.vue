<script setup lang="ts">
import { tr } from '../../i18n'
import { nextTick, ref, watch, computed } from 'vue'
import {
  Send,
  FolderOpen,
  RefreshCw,
  History,
  Plus,
  Square,
  ExternalLink,
  Monitor,
  ArrowDown,
} from 'lucide-vue-next'
import { roster } from '../../constants/people'
import type { Person } from '../../types/person'
import { useLive } from '../../composables/useLive'
import { OFFICE, STAFF_COUNT } from '../../constants/studio'
import { clockAt } from '../../utils/live'

const { state, run, busy, connected, pending, task, tab, slot, text, writable, published, child } =
  useLive()
const desktop = !!window.studio?.workspace
const props = defineProps<{ team: Person[] }>()
const emit = defineEmits<{ locate: [i: number] }>()
const label = (i: number) =>
  i === -1
    ? '通用子任务'
    : i === OFFICE
      ? '主管席'
      : desktop
        ? roster[i][1]
        : props.team[i].name + ' · ' + roster[i][1]
const feed = ref<HTMLElement>(),
  following = ref(true)
const disabled = computed(() => pending.value || !connected.value || !state.value.dir)
const queue = computed(
  () =>
    task.value &&
    !task.value.owned &&
    (!task.value.resumable ||
      !['已完成', '有工具失败', '失败', '已中断'].includes(task.value.status)),
)
const readOnly = computed(() => slot.value !== OFFICE && state.value.roles[slot.value]?.readOnly)
const checkWrite = computed(() =>
  tab.value === 'new'
    ? writable.value && !readOnly.value
    : tab.value === 'current' && !!task.value?.writable,
)
const sendLabel = computed(() =>
  tab.value === 'new'
    ? '发送给 Codex'
    : queue.value
      ? '加入原会话队列'
      : busy.value
        ? '追加要求'
        : '继续此会话',
)
const collaborate = ref(false)
const confirmWrite = ref(false)
function scroll() {
  if (feed.value) feed.value.scrollTop = feed.value.scrollHeight
}
function pinned() {
  if (feed.value)
    following.value = feed.value.scrollHeight - feed.value.scrollTop - feed.value.clientHeight < 52
}
watch(
  () => published.value?.feed,
  () => {
    if (following.value) nextTick(scroll)
  },
  { immediate: true },
)
watch([tab, child], () => {
  following.value = true
  nextTick(scroll)
  confirmWrite.value = false
})
watch(slot, () => {
  writable.value = false
  confirmWrite.value = false
})
async function submit() {
  if (!text.value.trim() || disabled.value) return
  const fresh = tab.value === 'new'
  if (fresh && writable.value && !confirmWrite.value) {
    confirmWrite.value = true
    return
  }
  if (
    await run(fresh ? 'start' : 'send', {
      slot: slot.value,
      text:
        fresh && slot.value === OFFICE && collaborate.value
          ? '请组织多智能体协作，遵循项目权限与 AGENTS.md。先明确需求和验收条件，再按职责分派给可用岗位，汇总讨论结果，协调实现与独立复核。没有可用子任务时如实说明。可用岗位为 ' +
            state.value.roles
              .filter((r) => r.ok)
              .map((r) => r.key)
              .join('、') +
            '。需求如下\n' +
            text.value
          : text.value,
      writable: writable.value,
      id: task.value?.id,
    })
  ) {
    collaborate.value = false
    text.value = ''
    following.value = true
  }
  confirmWrite.value = false
}
function history() {
  tab.value = 'history'
  run('list')
}
function returnToTask() {
  tab.value = 'current'
  child.value = ''
  text.value = ''
}
function draft() {
  tab.value = 'new'
  text.value = ''
  child.value = ''
  writable.value = false
  slot.value = OFFICE
}
</script>
<template>
  <div class="livePanel">
    <div class="linkline">
      <b :class="{ green: connected }">● {{ tr(state.connection) }} {{ state.account }}</b>
      <button :disabled="busy || pending" @click="run('connect')" :title="tr('重新连接')">
        <RefreshCw />{{ tr('重连') }}
      </button>
      <button :disabled="busy || pending" @click="run('choose')">
        <FolderOpen />{{ tr('选择项目') }}
      </button>
    </div>
    <p class="path" :title="state.dir">
      {{ state.dir || tr('请选择根目录包含 AGENTS.md 的可信项目') }}
    </p>
    <div class="linkline" v-if="connected && state.dir">
      <b :class="{ green: state.terminal?.includes('已通过') }">{{
        tr(state.terminal || '终端尚未检查')
      }}</b>
      <button
        :disabled="pending || busy"
        @click="run('check', { writable: checkWrite })"
        :title="
          tr(
            checkWrite
              ? '在本项目创建临时文件，读回并自动删除，不调用模型'
              : '只读运行 echo，不调用模型',
          )
        "
      >
        {{ tr(checkWrite ? '检查项目读写' : '检查终端') }}
      </button>
    </div>
    <p class="warning" v-if="state.error">{{ state.error }}</p>
    <div class="row bar">
      <button :class="{ active: tab === 'new' }" :disabled="busy || pending" @click="draft">
        <Plus />{{ tr('新任务') }}
      </button>
      <button :class="{ active: tab === 'history' }" :disabled="disabled || busy" @click="history">
        <History />{{ tr('会话') }}
      </button>
      <button v-if="task" :class="{ active: tab === 'current' }" @click="returnToTask">
        <Monitor />{{ tr('当前任务') }}
      </button>
    </div>
    <template v-if="tab === 'history'">
      <p class="muted">
        {{
          tr(
            '最多列出当前账号 40 个会话。选中后读取近四轮记录和关联子任务，约每 4.5 秒刷新。无专属角色的主会话显示在主管席。',
          )
        }}
      </p>
      <div class="history">
        <button
          v-for="s in state.sessions"
          :key="s.id"
          :disabled="pending"
          @click="run('open', { id: s.id })"
        >
          <b>{{ s.title }}</b><small
            >{{ tr(s.owned ? '工作室' : '外部会话') }} ·
            {{ new Date(s.updated * 1000).toLocaleString() }} · {{ s.id.slice(-6) }}</small
          >
        </button>
        <p v-if="!state.sessions.length">
          {{ tr(pending ? '正在读取…' : '此目录暂无会话，请核对所选项目。') }}
        </p>
      </div>
    </template>
    <template v-if="tab === 'new'">
      <label
        >{{ tr('负责人 ·') }} {{ state.roles.filter((v) => v.ok).length }} / {{ tr(STAFF_COUNT) }}
        {{ tr('份岗位配置') }}
        <select v-model="slot" :disabled="pending">
          <option :value="OFFICE">{{ tr('AI 主管 · 按需求分工') }}</option>
          <option v-for="(r, i) in state.roles" :key="r.key" :value="i" :disabled="!r.ok">
            {{ tr(label(i)) }} · {{ r.key }}{{ tr(r.ok ? '' : '（未配置）') }}
          </option>
        </select>
      </label>
      <label v-if="slot === OFFICE" class="check"
        >{{ tr('团队协作 · 允许主管分派子任务（可能增加额度消耗）')
        }}<input type="checkbox" v-model="collaborate"
      /></label>
      <label class="check"
        ><span>{{ tr('允许修改项目文件') }}</span
        ><input type="checkbox" v-model="writable" :disabled="pending || readOnly"
      /></label>
      <p :class="{ warning: writable }">
        {{
          tr(
            writable
              ? '项目写入模式 · 先在所选工程写入、读回并自动删除一个临时文件，通过后才派工。额外权限仍需单独授权。'
              : readOnly
                ? '此岗位强制只读。'
                : '只读模式 · 用于分析、问答和审查。',
          )
        }}
        {{ tr('发送会使用你的 Codex 额度。') }}
      </p>
    </template>
    <template v-if="tab === 'current' && task && published">
      <div class="row details">
        <button
          :disabled="published.slot < 0"
          @click="emit('locate', published.slot)"
          :title="tr('前往' + label(desktop ? OFFICE : published.slot))"
        >
          {{ tr(label(published.slot)) }} <ExternalLink />
        </button>
        <em>{{ tr(published.status) }}</em>
        <button v-if="!busy" :disabled="pending" @click="run('leave', { id: task.id })">
          {{ tr('移出看板') }}
        </button>
      </div>
      <p class="identifier">
        {{ tr(published.model || 'Codex') }} ·
        {{
          tr(
            task.owned || task.resumable
              ? task.writable
                ? '项目写入'
                : '只读'
              : '外部会话 · 原权限',
          )
        }}<span v-if="published.tokens"> · {{ published.tokens.toLocaleString() }} Tokens</span
        ><br />{{ published.id }}
        <template v-if="published.agent"><br />Codex · {{ published.agent }}</template>
      </p>
      <p v-if="task.sourceDir" class="path">{{ tr('会话目录 ·') }} {{ task.sourceDir }}</p>
      <small v-if="task.childWarning">{{ task.childWarning }}</small>
      <select v-if="Object.keys(task.child).length" v-model="child">
        <option value="">{{ tr('主任务') }}</option>
        <option v-for="c in task.child" :value="c.id" :key="c.id">
          {{ tr(label(c.slot)) }} · {{ tr(c.agent || 'Codex') }} · {{ tr(c.status) }} ·
          {{ c.id.slice(-6) }}
        </option>
      </select>
      <div class="stream" ref="feed" @scroll="pinned">
        <p v-if="!published.feed.length">{{ tr('等待 Codex 返回执行记录…') }}</p>
        <article
          v-for="e in published.feed"
          :key="e.id"
          :class="{
            mine: e.kind === '我',
            result: ['Codex', '历史回复'].includes(e.kind),
            failure: ['失败', '错误'].includes(e.kind),
          }"
        >
          <small
            >{{ tr(e.kind) }} <time>{{ clockAt(e.at) }}</time></small
          >
          <div>{{ e.text }}</div>
        </article>
      </div>
      <button class="outline" v-if="!following" @click="scroll">
        <ArrowDown />{{ tr('回到最新消息') }}
      </button>
      <p v-if="!task.owned" class="muted">
        {{ tr('最近同步') }} {{ clockAt(task.synced || 0) }} ·
        {{
          tr(
            queue
              ? '外部会话只支持排队，是否执行请在原客户端确认。'
              : '发送将以原工位和权限续接此工作室会话。',
          )
        }}
      </p>
      <p v-if="task.queued">
        {{ tr('已排队') }} {{ tr(task.queued) }} {{ tr('条，等待原端接收。') }}
      </p>
      <button v-if="child" class="outline" @click="child = ''">
        {{ tr('返回主任务追加要求') }}
      </button>
    </template>
    <template v-if="tab === 'new' || (tab === 'current' && task && !child)">
      <textarea
        v-model="text"
        rows="3"
        :disabled="pending"
        maxlength="10000"
        @keydown.ctrl.enter.prevent="submit"
        @input="confirmWrite = false"
        :placeholder="
          tr(tab === 'new' ? '输入任务，例如请只读分析项目结构和运行方式。' : '对原任务追加要求…')
        "
      ></textarea>
      <p v-if="confirmWrite" class="warning">
        {{ tr('将由') }} {{ tr(label(slot)) }} {{ tr('修改上方项目中的文件，请确认任务范围。') }}
      </p>
      <div class="row">
        <button
          v-if="tab === 'current' && task?.owned && task.status === '工作中'"
          class="outline"
          :disabled="pending"
          @click="run('interrupt', { id: task.id })"
        >
          <Square />{{ tr('中断本轮') }}
        </button>
        <button
          class="primary"
          :disabled="
            disabled ||
            !text.trim() ||
            (busy && task?.status !== '工作中') ||
            (tab === 'new' && slot !== OFFICE && !state.roles[slot]?.ok)
          "
          @click="submit"
        >
          <Send />{{ tr(pending ? '处理中…' : confirmWrite ? '确认写入并发送' : sendLabel) }}
        </button>
      </div>
    </template>
  </div>
</template>
<style scoped>
.livePanel {
  display: grid;
  gap: 12px;
  min-width: 0;
}
.linkline,
.details {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}
.linkline b,
.details em {
  margin-right: auto;
}
.linkline button,
.details button {
  padding: 6px;
  background: #1d3749;
  font-size: 12px;
}
.linkline svg,
.details svg,
.bar svg {
  width: 15px;
  height: 15px;
}
.green,
.result small {
  color: var(--mint);
}
.path,
.identifier {
  font-size: 12px;
  overflow-wrap: anywhere;
  user-select: text;
}
.warning {
  color: #ffd18d;
  background: #513e284a;
  border-radius: 9px;
  padding: 8px;
}
.bar {
  background: #0c1e2b;
  padding: 4px;
  border-radius: 10px;
}
.bar button {
  flex: 1;
  font-size: 13px;
}
.bar .active {
  background: #294855;
  color: #73ead2;
}
button:disabled {
  cursor: not-allowed;
}
textarea {
  resize: vertical;
  background: #0b1b28;
  border-radius: 12px;
  border: 1px solid #58737d;
  outline: none;
  font: inherit;
  line-height: 1.55;
  padding: 12px;
  color: white;
  width: 100%;
  min-height: 74px;
}
textarea:focus {
  border-color: var(--mint);
}
.stream,
.history {
  min-height: 140px;
  max-height: clamp(155px, 36vh, 420px);
  overflow: auto;
  scrollbar-width: thin;
  scrollbar-color: #486270 transparent;
}
.stream {
  background: #0c1c2a;
  border-radius: 12px;
  padding: 14px;
  user-select: text;
}
article {
  font-size: 12px;
  color: #abbdc9;
  line-height: 1.65;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
article + article {
  margin-top: 14px;
  border-top: 1px solid #ffffff0c;
  padding-top: 10px;
}
article small {
  margin-bottom: 4px;
  color: #d8b879;
  display: flex;
  justify-content: space-between;
}
time {
  color: #8da3b4;
}
.mine,
.result {
  font-size: 14px;
  color: #eef5f7;
}
.mine small {
  color: #85c1f9;
}
.history button {
  width: 100%;
  align-items: flex-start;
  text-align: left;
  flex-direction: column;
  overflow-wrap: anywhere;
  background: #1a3244;
  margin-bottom: 7px;
}
.history button:hover {
  background: #2a495b;
}
.history b {
  font-weight: 500;
}
article.failure {
  border-left: 3px solid #ff9278;
}
article.failure small {
  color: #ffad98;
}
</style>
