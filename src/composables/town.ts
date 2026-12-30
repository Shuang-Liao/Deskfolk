import { computed, reactive, ref, watch } from 'vue'
import { STAFF_COUNT } from '../constants/studio'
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
type Project = { title: string; team: number[]; stage: number; event: number }
const initial = () => ({
  coins: 30,
  demo: 0,
  real: 0,
  bugs: 0,
  streak: 0,
  best: 0,
  day: 0,
  owned: [] as number[],
  paid: [] as string[],
  people: Array.from({ length: STAFF_COUNT }, () => ({ xp: 0, skills: [] as number[] })),
  event: -1,
  project: null as Project | null,
  log: [] as string[],
})
const key = 'deskfolk-town-v1'
export const saveError = ref(false)
function load() {
  try {
    const data = JSON.parse(localStorage.getItem(key) || 'null')
    if (data?.people?.length === STAFF_COUNT && Array.isArray(data.paid))
      return data as ReturnType<typeof initial>
  } catch {
    saveError.value = true
  }
  return initial()
}
export const town = reactive(load())
watch(town, () => {
  try {
    localStorage.setItem(key, JSON.stringify(town))
    saveError.value = false
  } catch {
    saveError.value = true
  }
})
export const level = (i: number) => 1 + Math.floor(town.people[i].xp / 20)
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
export const title = (i: number) =>
  level(i) >= 3 ? titles[i] : level(i) === 2 ? '可靠伙伴' : '小镇新人'
export function learn(i: number, id: number) {
  const p = town.people[i]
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
export function deliver(team: number[], id = '', bug = false) {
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
  const crew = [...new Set(team)].filter((i) => town.people[i])
  const mentor = crew.length > 1 && crew.some((i) => town.people[i].skills.includes(1))
  let coins = id ? 60 : 25
  for (const i of crew) {
    const p = town.people[i]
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
export function startProject(text: string, event = -1) {
  if (town.project || !text.trim()) return
  const specialist = /数据库|SQL|查询/i.test(text)
    ? 7
    : /移动|手机|安卓/.test(text)
      ? 6
      : /接口|服务端|后端/.test(text)
        ? 5
        : 4
  town.project = {
    title: text.trim(),
    team: events[event]?.team ?? [0, specialist, 8],
    event,
    stage: 0,
  }
  if (event >= 0) town.event = -1
  record('启动模拟协作 · ' + text)
}
export function advanceProject(names: string[]) {
  const p = town.project
  if (!p || p.stage >= 3) return
  const [a, b, c] = p.team.map((i) => names[i])
  const steps = [
    a + '：围绕「' + p.title + '」列好验收条件了，交给' + b + '。',
    b + '：方案已完成，请' + c + '检查正常流程和边界情况。',
    c + '：模拟复核通过，请主管验收。',
  ]
  record(steps[p.stage++])
}
export function acceptProject() {
  const p = town.project
  if (p?.stage !== 3) return
  deliver(p.team, '', p.event === 0)
  town.project = null
}
