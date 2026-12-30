<script setup lang="ts">
import { computed, ref, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import {
  Boxes,
  Footprints,
  Settings2,
  Maximize,
  Minimize,
  UsersRound,
  ClipboardList,
  HelpCircle,
  Plus,
  Minus,
  Scan,
  Tag,
  RotateCcw,
  Play,
  Check,
  ChevronRight,
  X,
  ArrowRight,
  Clock3,
  Monitor,
  Coffee,
  BriefcaseBusiness,
  Presentation,
  MapPin,
  Armchair,
  SquarePen,
  MousePointer2,
  Compass,
  Send,
  Flag,
  Undo2,
  Info,
  CheckCheck,
  Move3d,
  DoorOpen,
  LocateFixed,
} from 'lucide-vue-next'
import { createWorld } from './engine'
import { defaults, roster } from './people'
import CodexPanel from './CodexPanel.vue'
import { live, initLive, state, connected, task, busy, pending, selectSlot, screens } from './live'
let stopLive: (() => void) | undefined
function changeMode() {
  if (busy.value || pending.value) {
    toast('请等待当前操作结束后再切换')
    return
  }
  if (!window.studio) {
    toast('真实模式请使用桌面应用')
    return
  }
  if (meeting.value) toggleMeeting()
  live.value = !live.value
  localStorage.setItem('studio-live', live.value ? '1' : '0')
  if (live.value && !stopLive) stopLive = initLive()
  show()
}
const liveTitle = computed(() => task.value?.title || '新建任务或查看会话')

const canvas = ref<HTMLCanvasElement>(),
  labelRefs: HTMLElement[] = []
let world: ReturnType<typeof createWorld> | undefined
const saved = () => {
  try {
    const p = JSON.parse(localStorage.getItem('phm-team') || 'null')
    if (
      p?.length === 12 &&
      p.every((v: any) => roster[v.style] && typeof v.name === 'string' && typeof v.role === 'string')
    )
      return p as ReturnType<typeof defaults>
  } catch {}
  return defaults()
}
const team = ref(saved()),
  fp = ref(false),
  tags = ref(true),
  full = ref(false),
  ready = ref(false),
  error = ref(''),
  near = ref(-1),
  selected = ref(0),
  panel = ref(''),
  software = ref(false),
  high = ref(true),
  locked = ref(false)
const places = ['老板办公室', '研发会议室', '咖啡休息区'],
  spotIcons = [BriefcaseBusiness, Presentation, Coffee]
const role = (i: number) => (live.value ? roster[i]?.[1] : team.value[i]?.role) ?? places[i - 12]
const name = (i: number) => team.value[i]?.name ?? places[i - 12]
const stages = ['待发布', '前端开发', '窄屏复核', '待验收', '已验收']
const phase = ref(0),
  round = ref(1),
  meeting = ref(false),
  feedback = ref(''),
  latest = ref(''),
  note = ref(''),
  edit = ref({ ...team.value[0] })
const issue = '柏拉图默认展示十项'
const demoTitle = computed(() => (round.value > 1 ? issue + ' · 第 ' + round.value + ' 轮' : issue))
const current = computed(() => (live.value ? (task.value?.slot ?? 12) : [12, 4, 8, 12, 12][phase.value]))
const statuses = computed(() =>
  team.value.map((_, i) => {
    if (live.value) return screens.value[i].status
    if (meeting.value && [0, 4, 8].includes(i)) return '会议中'
    if (phase.value === 0) return '待命'
    if (i === 4) return phase.value === 1 ? '工作中' : '已交付'
    if (i === 8) return ['待命', '待复核', '工作中', '已复核', '已复核'][phase.value]
    return '待命'
  }),
)
const taskCopy = [
  '老板电脑中有一份演示需求。发布后，前端和测试将按顺序接手。',
  '前端调整横轴标签和柱间距，让十项数据在同一屏内显示。',
  '测试检查窄屏下的十根柱子与标签，确认无需横向拖动。',
  '窄屏检查已通过。请老板查看演示结果，决定验收或退回。',
  '本轮演示已结束，结果仅保留在当前体验中。',
]
const actions = ['发布模拟任务', '提交测试', '通过复核', '确认验收', '重新体验']
const log = ref<string[]>([])
const titles: Record<string, string> = {
  codex: 'Codex 工作台',
  staff: '员工名册',
  person: '员工工位',
  edit: '编辑员工',
  task: '老板办公室',
  cafe: '咖啡休息区',
  meeting: '研发会议室',
  help: '操作指南',
  prefs: '工作室设置',
}
const time = ref(''),
  msg = ref(''),
  hint = ref(-1)
let timer = 0,
  noticeTimer = 0
const clock = () => {
  time.value = new Date().toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}
function toast(s: string) {
  msg.value = s
  clearTimeout(noticeTimer)
  noticeTimer = window.setTimeout(() => (msg.value = ''), 2900)
}
function show(s = '') {
  if (live.value && ['task', 'meeting', 'person'].includes(s)) {
    selectSlot(s === 'person' ? selected.value : 12)
    s = 'codex'
  }
  panel.value = s
  world?.pause(!!s)
  hint.value = -1
}
function open(i: number) {
  if (i < 0) return
  if (i < 12) {
    selected.value = i
    show('person')
  } else show(['task', 'meeting', 'cafe'][i - 12])
}
function mode(on: boolean) {
  show()
  fp.value = on
  world?.mode(on)
}
function go(i: number) {
  if (statuses.value[i] === '会议中') i = 13
  show()
  if (!fp.value) mode(true)
  world?.locate(i)
  toast('已到达 · ' + role(i) + '   按 E 互动')
}
function editSelected() {
  edit.value = { ...team.value[selected.value] }
  show('edit')
}
function restartDemo() {
  reset()
  show()
}
function save() {
  const i = selected.value,
    p = edit.value
  if (!p.name.trim() || !p.role.trim()) return
  if (team.value[i].style !== p.style) world?.replace(i, p.style)
  team.value[i] = { ...p, name: p.name.trim(), role: p.role.trim() }
  try {
    localStorage.setItem('phm-team', JSON.stringify(team.value))
    toast('已保存在本机')
  } catch {
    toast('本次有效，未能保存到本机')
  }
  show('person')
}
function toggleMeeting() {
  meeting.value = !meeting.value
  if (meeting.value) {
    show()
    mode(false)
    world?.focus(13)
    toast('产品、前端、测试已到会议室 · M 结束会议')
  } else {
    show()
    world?.overview()
    toast('会议结束，已返回工位')
  }
}
function reset() {
  meeting.value = false
  phase.value = 0
  round.value = 1
  feedback.value = latest.value = note.value = ''
  log.value = []
  toast('模拟任务已重置')
}
function advance() {
  meeting.value = false
  if (phase.value === 4) {
    reset()
    return
  }
  log.value.push(
    [
      '主管已分派 · ' + name(4) + ' 负责前端，' + name(8) + ' 负责复核',
      name(4) + ' 已提交十项同屏方案',
      name(8) + ' 复核通过 · 1024 和 1366 宽度均可见十项',
      '老板已验收 · 任务完成',
    ][phase.value],
  )
  phase.value++
  toast(taskCopy[phase.value])
  if (phase.value < 3) show()
  else show('task')
}
function back() {
  meeting.value = false
  latest.value = feedback.value.trim() || '请调整窄屏下的标签间距'
  log.value.push('老板退回 · ' + latest.value)
  phase.value = 1
  round.value++
  feedback.value = ''
  show()
  toast('已退回给 ' + name(4))
}
function supplement() {
  if (!note.value.trim()) return
  latest.value = note.value.trim()
  log.value.push('追加要求 · ' + latest.value)
  note.value = ''
  toast('已加入本轮模拟任务')
}
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    toast('当前窗口无法切换全屏')
  }
}
function keys(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    if (panel.value) {
      show()
      return
    }
    if (fp.value && !locked.value) mode(false)
    return
  }
  if (
    e.target instanceof HTMLInputElement ||
    e.target instanceof HTMLTextAreaElement ||
    e.target instanceof HTMLSelectElement ||
    e.repeat ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey
  )
    return
  if (e.code === 'Tab' && !panel.value) {
    e.preventDefault()
    show('staff')
    return
  }
  if (panel.value) return
  if (e.code === 'KeyF') mode(!fp.value)
  if (e.code === 'KeyE' && fp.value) open(near.value)
  if (e.code === 'KeyM') live.value ? go(13) : show('meeting')
  if (e.code === 'KeyT') show('task')
  if (e.code === 'KeyH') tags.value = !tags.value
}
const fullChanged = () => (full.value = !!document.fullscreenElement)
const lockChanged = () => (locked.value = !!document.pointerLockElement)
const sync = () =>
  world?.update(
    team.value,
    statuses.value,
    live.value ? liveTitle.value : demoTitle.value,
    meeting.value,
    live.value ? screens.value : undefined,
  )
let syncTimer = 0
watch(
  [team, statuses, demoTitle, screens, live],
  () => {
    if (!syncTimer)
      syncTimer = window.setTimeout(() => {
        syncTimer = 0
        sync()
      }, 135)
  },
  { deep: true },
)
watch(high, (v) => world?.quality(v))
onMounted(async () => {
  if (live.value) stopLive = initLive()
  clock()
  timer = window.setInterval(clock, 10000)
  window.addEventListener('keydown', keys)
  document.addEventListener('fullscreenchange', fullChanged)
  document.addEventListener('pointerlockchange', lockChanged)
  await nextTick()
  try {
    world = createWorld(canvas.value!, team.value, labelRefs, (i) => (near.value = i), open)
    software.value = world.software
    high.value = !world.software
    sync()
    requestAnimationFrame(() => (ready.value = true))
  } catch (e) {
    console.error(e)
    error.value = '场景加载失败，请检查显卡驱动与 WebGL 2 支持。'
  }
})
onBeforeUnmount(() => {
  stopLive?.()
  clearTimeout(syncTimer)
  clearInterval(timer)
  clearTimeout(noticeTimer)
  world?.dispose()
  window.removeEventListener('keydown', keys)
  document.removeEventListener('fullscreenchange', fullChanged)
  document.removeEventListener('pointerlockchange', lockChanged)
})
</script>
<template>
  <main :class="{ fp }">
    <header>
      <div class="brand">
        <div class="brandIcon"><i /><i /><i /></div>
        <div>
          <b>PHM <em>AI</em> Studio</b><small>数字员工工作室</small>
        </div>
      </div>
      <button
        class="demo"
        :class="{ connected: live && connected }"
        title="打开 Codex 工作台"
        @click="live ? show('task') : show('prefs')"
      >
        <i />{{ live ? 'Codex · ' + state.connection : '模拟演示' }}<span class="buildTag">v0.2.4</span>
      </button>
      <div class="switch">
        <button :class="{ on: !fp }" @click="mode(false)"><Boxes />微缩全景</button
        ><button :class="{ on: fp }" @click="mode(true)"><Footprints />第一人称</button>
      </div>
      <div class="tools">
        <span class="time"><Clock3 />{{ time }}</span>
        <button title="操作指南" @click="show('help')"><HelpCircle /></button
        ><button title="工作室设置" @click="show('prefs')"><Settings2 /></button>
        <button title="全屏" @click="fullscreen"><component :is="full ? Minimize : Maximize" /></button>
      </div>
    </header>
    <section class="stage">
      <canvas ref="canvas"></canvas>
      <div v-if="!ready" class="load">{{ error || '正在布置工作室…' }}</div>
      <div v-show="!fp && ready" class="labels">
        <button
          v-for="(_, i) in 15"
          :key="i"
          :ref="
            (el) => {
              if (el) labelRefs[i] = el as HTMLElement
            }
          "
          v-show="statuses[i] !== '会议中' && (tags || i === current || i === hint)"
          class="pin"
          :class="{
            place: i >= 12,
            assigned: live && i < 12 && !!screens[i]?.id,
            problem: live && ['有工具失败', '失败', '未确认', '已中断'].includes(statuses[i]),
            active: live ? screens[i]?.status === '工作中' : i === current && phase !== 4,
          }"
          :title="i < 12 ? name(i) + ' · ' + role(i) + ' · ' + statuses[i] : role(i)"
          @click="open(i)"
          @mouseenter="hint = i"
          @mouseleave="hint = -1"
        >
          <component v-if="i >= 12" :is="spotIcons[i - 12]" /><i v-else />{{ name(i) }}
          <span v-if="i < 12" class="pinRole">{{ role(i) }}</span>
          <small v-if="live && screens[i]?.output && i === hint" class="realHover"
            >{{ statuses[i] }} · {{ screens[i].kind }} · {{ screens[i].output.slice(-88) }}</small
          >
          <small v-else-if="i === hint && i < 12">{{ statuses[i] }}</small>
        </button>
      </div>
      <button class="summary glass" @click="show('staff')">
        <div class="summaryIcon"><UsersRound /></div>
        <span
          ><b>研发团队 · {{ live ? state.roles.filter(r => r.ok).length + '/' + team.length + ' 已配置' : team.length + ' 人' }}</b
          ><small
            ><i /> {{ meeting ? '3 会议中' : statuses.filter((v) => v === '工作中').length + ' 工作中' }}
            <template v-if="!live && !meeting && phase"
              ><span>·</span>
              {{ phase === 1 ? '1 待复核' : phase === 2 ? '1 已交付' : '2 已完成' }}</template
            >
            <span>·</span>
            {{
              live
                ? !connected ? state.connection : task?.childWarning ? '同步异常' : !task ? (pending ? '同步中' : '待选会话') : screens.slice(0, 12).some(s => s.id)
                  ? screens.slice(0, 12).filter(s => s.id).length + ' 有任务记录'
                  : task.slot === 12 ? '主管席' : '等待分派'
                : statuses.filter((v) => v === '待命').length + ' 待命'
            }}</small
          ></span
        ><ChevronRight />
      </button>
      <button class="mission glass" @click="show('task')">
        <span class="missionIcon"><ClipboardList /></span
        ><span
          ><small
            >{{ live ? 'Codex 任务' : '任务中心' }}
            <em :class="{ completed: live && task?.status === '已完成' }">{{
              live ? (task?.status ?? state.connection) : stages[phase]
            }}</em></small
          ><b class="missionText">{{ live ? liveTitle : issue }}</b></span
        ><ChevronRight />
      </button>
      <button v-if="live && task && !fp" class="realCaption glass" @click="show('task')">
        <small
          >{{ task.slot === 12 ? '主管席' : name(task.slot) }} · {{ task.status }}　{{
            screens[task.slot].kind
          }}
          {{ screens[task.slot].time }}</small
        >
        <span>{{ screens[task.slot].output.slice(-86) || '等待 Codex 返回记录' }}</span>
      </button>
      <div v-if="!fp" class="zoom glass">
        <button :class="{ lit: tags }" title="工位标签 H" @click="tags = !tags"><Tag /></button>
        <hr />
        <button title="放大" @click="world?.changeZoom(0.25)"><Plus /></button
        ><button title="缩小" @click="world?.changeZoom(-0.25)"><Minus /></button
        ><button title="重置视角" @click="world?.overview()"><Scan /></button>
      </div>
      <div v-else class="cross"></div>
      <div v-if="fp && near >= 0" class="prompt glass">
        <kbd>E</kbd> {{ near >= 12 ? '进入' : '查看' }}{{ name(near) }}
        {{ near < 12 ? ' · ' + role(near) : '' }}
      </div>
      <div v-if="msg" class="toast glass" role="status"><Info />{{ msg }}</div>
      <div class="hint" v-if="!fp"><MousePointer2 />拖动旋转 <span />右键平移 <span />滚轮缩放</div>
      <nav class="glass" v-if="!fp">
        <button @click="show('staff')"><UsersRound />员工 <kbd>Tab</kbd></button
        ><button @click="live ? go(13) : show('meeting')">
          <Presentation />{{ meeting ? '会议中' : '会议室' }}</button
        ><button @click="show('cafe')"><Coffee />休息区</button>
        <button v-if="live" class="mainBtn" @click="show('task')"><Monitor />Codex 工作台</button>
        <button v-else-if="meeting" class="mainBtn" @click="toggleMeeting"><DoorOpen />结束会议</button>
        <button v-else class="mainBtn" @click="show('task')">
          <component :is="phase ? ClipboardList : Plus" />{{
            phase === 0 ? '发布任务' : phase === 3 ? '验收成果' : '查看任务'
          }}
        </button>
      </nav>
      <div v-else class="walk glass">
        <kbd>W A S D</kbd>移动 <kbd>Shift</kbd>加速
        <span>{{ locked ? '鼠标转向' : '单击场景控制视角' }}</span><kbd>E</kbd>互动 <kbd>Esc</kbd>解锁
        <kbd>F</kbd>全景
      </div>
      <button v-if="!fp" class="explore" @click="mode(true)"><Compass />进入办公室 <kbd>F</kbd></button>
    </section>
    <div class="shade" v-if="panel" @mousedown.self="show()">
      <aside
        :class="{ wide: panel === 'staff' || panel === 'codex' }"
        role="dialog"
        :aria-label="titles[panel]"
      >
        <div class="title">
          <div>
            <small>PHM AI STUDIO　/　{{ live ? '本机 Codex' : '模拟演示' }}</small>
            <h2>{{ titles[panel] }}</h2>
          </div>
          <button @click="show()" title="关闭"><X /></button>
        </div>
        <CodexPanel v-if="panel === 'codex'" :team="team" @locate="go" />
        <template v-if="panel === 'staff'">
          <p v-if="live">已配置 {{ state.roles.filter(r => r.ok).length }} / 12 个岗位 · {{ task ? '只显示当前会话的分工，待命表示没有对应任务记录。' : '按 T 选择会话或给工位派发任务。' }}</p>
          <p v-else>12 个工位 · 选择员工查看职责，或直接到达工位</p>
          <div class="list">
            <div class="employee" v-for="(p, i) in team" :key="i">
              <button @click="open(i)">
                <b class="number" :style="{ backgroundColor: roster[p.style][4] }">{{
                  String(i + 1).padStart(2, '0')
                }}</b><span
                  >{{ p.name }}<small>{{ live ? roster[i][1] : p.role }}</small></span
                ><em :class="{ green: live ? !!screens[i].id : statuses[i] !== '待命' }">{{
                  statuses[i]
                }}</em>
              </button>
              <button @click="go(i)" :title="'前往' + p.name"><MapPin /></button>
            </div>
          </div>
          <button class="outline" @click="go(12)"><BriefcaseBusiness />回到老板办公室</button>
        </template>
        <template v-if="panel === 'person'">
          <div class="hero">
            <b class="number" :style="{ backgroundColor: roster[team[selected].style][4] }">{{
              String(selected + 1).padStart(2, '0')
            }}</b>
            <section>
              <h3>{{ name(selected) }} · {{ role(selected) }}</h3>
              <p>{{ roster[team[selected].style][2] }}</p>
            </section>
            <button title="编辑员工" @click="editSelected">
              <SquarePen />
            </button>
          </div>
          <div class="card">
            <small
              ><Monitor />当前任务 <em>{{ statuses[selected] }}</em></small
            >
            <h3>{{ statuses[selected] === '待命' ? '暂无分配任务' : demoTitle }}</h3>
            <p>{{ statuses[selected] === '待命' ? '工位已就绪，等待主管分派。' : taskCopy[phase] }}</p>
            <p v-if="latest && statuses[selected] !== '待命'">补充说明 · {{ latest }}</p>
          </div>
          <template v-if="current === selected && !meeting">
            <form @submit.prevent="supplement">
              <input maxlength="70" placeholder="追加模拟要求" v-model="note" /><button title="发送">
                <Send />
              </button>
            </form>
            <button class="primary" @click="advance"><Check />{{ actions[phase] }}</button>
          </template>
          <button v-else class="primary" @click="show('task')"><ClipboardList />打开任务中心</button>
          <div class="row">
            <button class="outline" @click="go(selected)"><LocateFixed />前往工位</button
            ><button class="outline" @click="show('staff')"><UsersRound />员工名册</button>
          </div>
        </template>
        <template v-if="panel === 'edit'">
          <label>姓名<input v-model="edit.name" maxlength="6" /></label
          ><label>演示岗位<input v-model="edit.role" maxlength="10" /></label>
          <label
            >形象预设<select v-model="edit.style">
              <option v-for="(p, i) in roster" :key="i" :value="i">
                {{ p[0] }} · {{ p[3] }} · {{ p[2] }}
              </option>
            </select></label
          >
          <p>仅修改本机演示资料，保留原工位的任务分工。</p>
          <button class="primary" @click="save" :disabled="!edit.name.trim() || !edit.role.trim()">
            保存资料
          </button>
          <button class="outline" @click="edit = defaults()[selected]">恢复默认资料</button>
        </template>
        <template v-if="panel === 'task' || panel === 'meeting'">
          <div class="card">
            <small
              ><Flag />{{ panel === 'meeting' ? '会议议题' : '模拟任务  /  PHM-001'
              }}<em>{{ stages[phase] }}</em></small
            >
            <h3>{{ demoTitle }}</h3>
            <p>{{ taskCopy[phase] }}</p>
            <div class="steps"><i v-for="n in 4" :key="n" :class="{ done: n <= phase }" /></div>
            <div v-if="phase >= 2" class="chart">
              <div v-for="(h, i) in [75, 65, 58, 50, 46, 39, 32, 24, 16, 12]" :key="i">
                <span :style="{ height: h + '%' }" />{{ i + 1 }}
              </div>
            </div>
            <p v-if="phase >= 2">十项同屏 · 模拟数据</p>
          </div>
          <button v-if="panel === 'meeting'" class="primary" @click="toggleMeeting">
            <UsersRound />{{ meeting ? '结束会议，返回工位' : '召集产品、前端和测试' }}
          </button>
          <div class="row" v-if="!meeting">
            <button class="outline" @click="go(4)"><MapPin />前端 · {{ name(4) }}</button
            ><button class="outline" @click="go(8)"><MapPin />测试 · {{ name(8) }}</button>
          </div>
          <div v-if="log.length" class="log">
            <p v-for="(s, i) in log.slice(-5)" :key="i"><CheckCheck />{{ s }}</p>
          </div>
          <input v-if="phase === 3" v-model="feedback" placeholder="退回意见（可选）" maxlength="70" />
          <button v-if="meeting && panel === 'task'" class="outline" @click="show('meeting')">
            会议进行中 · 查看会议
          </button>
          <div v-if="!meeting" class="row">
            <button v-if="phase === 3" class="outline" @click="back"><Undo2 />退回</button>
            <button class="primary" @click="advance">
              <component :is="phase === 4 ? RotateCcw : phase === 0 ? Play : ArrowRight" />{{
                actions[phase]
              }}
            </button>
          </div>
          <button class="outline" @click="go(panel === 'task' ? 12 : 13)">
            <Footprints />前往{{ titles[panel] }}
          </button>
          <p class="muted">仅演示任务流转，不调用 Codex，不修改 PHM 数据。</p>
        </template>
        <template v-if="panel === 'cafe'">
          <div class="card">
            <Coffee />
            <h3>Studio Café</h3>
            <p>休息一下。沿着木地板走过中央通道，另一侧是沙发休息区。</p>
          </div>
          <button class="primary" @click="go(14)"><Coffee />前往咖啡吧</button>
        </template>
        <template v-if="panel === 'help'">
          <div class="card">
            <small><Move3d />微缩全景</small>
            <p>拖动旋转，右键拖动平移，滚轮缩放。点击员工或工位查看任务。按 H 开关标签。</p>
          </div>
          <div class="card">
            <small><Footprints />第一人称</small>
            <p>
              F 切换视角，WASD 行走，Shift 加速。单击场景后移动鼠标转向，或按左右方向键。按 E
              与面前工位互动，Esc 释放鼠标。
            </p>
          </div>
          <div class="card">
            <p v-if="live">
              T
              打开工作台，新建任务或选择已有会话。直接点工位按对应角色派工。外部会话回复会排队，只有自建任务可以中断。
            </p>
            <small v-if="!live"><Armchair />体验路线</small>
            <p v-if="!live">
              T 发布任务 → Tab 定位前端工位 → E 提交测试 → 到测试工位通过复核 → 老板验收或退回。按 M
              打开会议议题。
            </p>
          </div>
          <button class="primary" @click="show('task')">开始体验<ArrowRight /></button>
        </template>
        <template v-if="panel === 'prefs'">
          <label class="check">全景工位标签<input type="checkbox" v-model="tags" /></label>
          <label class="check">高清渲染<input type="checkbox" v-model="high" /></label>
          <p v-if="software">检测到软件渲染，建议关闭高清渲染以提高流畅度。</p>
          <p v-else>运行不流畅时可关闭高清渲染。</p>
          <button class="outline" @click="changeMode" :disabled="busy || pending">
            {{ live ? '切换到离线模拟' : '切换到真实 Codex' }}
          </button>
          <button v-if="!live" class="outline" @click="restartDemo"><RotateCcw />重置模拟任务</button>
          <div class="card">
            <small>PHM AI Studio　v0.2.4</small>
            <p>真实模式使用本人 Codex 账号。已派发任务保存在 Codex 会话中。离线模式仅使用示例数据。</p>
          </div>
        </template>
      </aside>
    </div>
  </main>
</template>
