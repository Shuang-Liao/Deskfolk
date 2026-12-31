import { computed, reactive, ref, watch } from 'vue'
import type { Person } from '../types/person'
import { createTown, createGrowth, type Member } from '../utils/town'
import { useStorage } from './useStorage'
import type { Task } from '../types/live'

export const shop = [
  { name: '窗台花园', cost: 25, desc: '给办公室两侧的窗台添上绿植' },
  { name: '阅读角', cost: 50, desc: '在沙发旁摆放彩色书架' },
  { name: '观景露台', cost: 100, desc: '向入口外扩建，第一人称可走上露台' },
]
export const skills = [
  { name: '专注', desc: '交付经验 +5' },
  { name: '带教', desc: '团队交付时全员额外获得 3 经验' },
  { name: '精算', desc: '每次参与交付多赚 5 金币' },
]
export const events = [
  {
    title: '紧急缺陷',
    who: 8,
    text: '提交按钮连点两次会生成重复订单。请安排修复并回归。',
    accept: '修复重复提交',
    team: [5, 4, 8],
  },
  {
    title: '优化建议',
    who: 4,
    text: '看板滚动有些卡顿，可以一起检查渲染开销吗？',
    accept: '安排性能优化',
    team: [1, 4, 8],
  },
  {
    title: '会议申请',
    who: 0,
    text: '移动端和网页上的状态名称不同。想约大家统一口径。',
    accept: '召集评审会',
    team: [0, 6, 4],
  },
]
export const town = reactive(createTown())
export const saveError = ref(false)

export function restoreTown(
  progress: Partial<ReturnType<typeof createTown>> | null,
  desktop: boolean,
) {
  const state = Object.assign(createTown(), structuredClone(progress))
  if (desktop) {
    if (state.desktopTheme !== 'town') state.desktopTheme = 'studio'
    // Preserve old slot-based assignments separately; old slots never identify AI staff.
    if (
      state.project?.team.some((id) => typeof id === 'number') ||
      (state.event >= 0 && typeof state.author !== 'string')
    ) {
      state.legacyActivity = { event: state.event, project: state.project }
      state.event = -1
      state.author = null
      state.project = null
    }
  }
  Object.assign(town, state)
}

export function useTownStorage() {
  const { adapter, progress } = useStorage()
  restoreTown(progress, !!window.studio?.workspace)
  let writes = Promise.resolve()
  function save() {
    const snapshot = JSON.parse(JSON.stringify(town))
    writes = writes
      .then(() => adapter.saveTown(snapshot))
      .then(
        () => {
          saveError.value = false
        },
        () => {
          saveError.value = true
        },
      )
  }
  watch(town, save)
  return save
}

export function member(team: Person[], index: number): Member {
  const id = team[index]?.id
  return id === undefined ? index : `ai:${id}`
}
export function indexOfMember(team: Person[], key: Member) {
  return team.findIndex((_, i) => member(team, i) === key)
}
export function growth(key: Member) {
  if (typeof key === 'number') return town.people[key]
  if (!town.staffGrowth[key]) town.staffGrowth[key] = createGrowth()
  return town.staffGrowth[key]
}
export const level = (i: Member) => 1 + Math.floor(growth(i).xp / 20)
const titles = [
  '需求捕手',
  '蓝图大师',
  '色彩魔法师',
  '现场先锋',
  '像素匠人',
  '接口专家',
  '掌上达人',
  '数据管家',
  '缺陷猎手',
  '质量守门人',
  '上线舵手',
  '知识领航员',
]
export const title = (i: Member) =>
  level(i) >= 3
    ? typeof i === 'string'
      ? '小镇骨干'
      : titles[i]
    : level(i) === 2
      ? '可靠伙伴'
      : '小镇新人'
export function learn(i: Member, id: number) {
  const p = growth(i)
  if (
    !skills[id] ||
    p.skills.includes(id) ||
    level(i) <= p.skills.length + 1 ||
    (id !== 0 && !p.skills.includes(0))
  )
    return
  p.skills.push(id)
}
export function buy(i: number) {
  if (!shop[i] || town.owned.includes(i) || town.coins < shop[i].cost) return
  town.coins -= shop[i].cost
  town.owned.push(i)
}
export function record(line: string) {
  town.log.unshift(line)
  town.log.length = Math.min(12, town.log.length)
}
export function deliver(team: Member[], id = '', bug = false) {
  if (id && town.paid.includes(id)) return
  if (id) {
    town.real++
    town.paid.push(id)
  } else town.demo++
  const now = new Date()
  const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000
  if (day !== town.day) {
    town.streak = day === town.day + 1 ? town.streak + 1 : 1
    town.best = Math.max(town.best, town.streak)
    town.day = day
  }
  if (bug) town.bugs++
  const crew = [...new Set(team)].filter((i) => growth(i))
  const mentor = crew.length > 1 && crew.some((i) => growth(i).skills.includes(1))
  let coins = id ? 60 : 25
  for (const i of crew) {
    const p = growth(i)
    p.xp += (id ? 30 : 20) + (mentor ? 3 : 0) + (p.skills.includes(0) ? 5 : 0)
    if (p.skills.includes(2)) coins += 5
  }
  town.coins += coins
  record((id ? 'Codex 完成一轮' : '模拟项目验收') + ' · +' + coins + ' 金币')
}
export function observeTurn(t: Task | null, previous?: Task | null) {
  if (
    !t?.owned ||
    !t.turn ||
    t.status !== '已完成' ||
    previous?.id !== t.id ||
    !['启动中', '工作中', '待授权'].includes(previous.status) ||
    (previous.turn && previous.turn !== t.turn)
  )
    return
  deliver(
    [
      t.slot,
      ...Object.values(t.child)
        .filter((s) => s.status === '已完成')
        .map((s) => s.slot),
    ],
    t.id + '/' + t.turn,
  )
}
export const badges = computed(
  () =>
    [
      ['初次交付', '验收首个项目', town.demo + town.real > 0],
      ['稳定输出', '连续 3 天交付', town.best >= 3],
      ['救火队长', '完成紧急缺陷事件', town.bugs > 0],
      ['实战派', '完成一轮本机 Codex 工作', town.real > 0],
      ['向外生长', '建成观景露台', town.owned.includes(2)],
    ] as const,
)

export function rollEvent(team: Person[]) {
  if (!team.length || town.event >= 0 || town.project) return false
  town.event = Math.floor(Math.random() * events.length)
  const e = events[town.event]
  const who = team[0].id === undefined ? e.who : Math.floor(Math.random() * team.length)
  town.author = member(team, who)
  record('模拟事件 · ' + team[who].name + '提出了「' + e.title + '」')
  return true
}
export function dismissEvent() {
  town.event = -1
  town.author = null
}

export function stepsFor(count: number) {
  return count === 0
    ? []
    : count === 1
      ? ['独立完成']
      : count === 2
        ? ['执行', '复核']
        : ['明确需求', '执行', '复核']
}

function defaultSlots(text: string, event: number) {
  const specialist = /数据库|SQL|查询/i.test(text)
    ? 7
    : /移动|手机|安卓/.test(text)
      ? 6
      : /接口|服务端|后端/.test(text)
        ? 5
        : 4
  return events[event]?.team ?? [0, specialist, 8]
}

export function recommend(team: Person[], text: string, event = -1): Member[] {
  if (!team.length) return []
  if (team[0].id === undefined) return defaultSlots(text, event)
  const execution = /数据库|SQL|查询/i.test(text)
    ? /数据|SQL/i
    : /移动|手机|安卓/.test(text)
      ? /移动|安卓|客户端/
      : /接口|服务端|后端/.test(text)
        ? /后端|服务端|接口/
        : /前端|开发|研发/
  const roles = [/产品|需求|经理|架构/, execution, /测试|质量|复核|QA/i]
  const preferences = team.length === 1 ? [execution] : team.length === 2 ? roles.slice(1) : roles
  const available = new Set(team.map((_, i) => i))
  // Reserve exact matches before filling unrelated custom roles.
  const matches = preferences.map((pattern) => {
    const index = [...available].find((i) => pattern.test(team[i].role))
    if (index !== undefined) available.delete(index)
    return index
  })
  const rest = [...available]
  return matches.map((i) => member(team, i ?? rest.shift()!))
}

export function startProject(text: string, event = -1, team: Member[] = defaultSlots(text, event)) {
  if (
    town.project ||
    !text.trim() ||
    !team.length ||
    team.length > 3 ||
    new Set(team).size !== team.length
  )
    return
  town.project = { title: text.trim(), team: [...team], event, stage: 0 }
  if (event >= 0) dismissEvent()
  record('启动模拟协作 · ' + text)
}
export function advanceProject(team: Person[]) {
  const p = town.project
  if (!p || p.stage >= p.team.length) return
  const crew = p.team.map((key) => team[indexOfMember(team, key)]?.name)
  if (crew.some((name) => !name)) return
  const [a, b, c] = crew
  const steps =
    crew.length === 1
      ? [a + '：已独立完成「' + p.title + '」，请主管验收。']
      : crew.length === 2
        ? [
            a + '：已完成「' + p.title + '」，交给' + b + '复核。',
            b + '：模拟复核通过，请主管验收。',
          ]
        : [
            a + '：围绕「' + p.title + '」列好验收条件了，交给' + b + '。',
            b + '：方案已完成，请' + c + '检查正常流程和边界情况。',
            c + '：模拟复核通过，请主管验收。',
          ]
  record(steps[p.stage++])
}
export function acceptProject() {
  const p = town.project
  if (!p || p.stage !== p.team.length) return
  deliver(p.team, '', p.event === 0)
  town.project = null
}
