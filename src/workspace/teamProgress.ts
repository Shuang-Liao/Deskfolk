import { computed } from 'vue'
import { data } from './state'

export type MemberWork = {
  key: string
  employee: number | null
  name: string
  role: string
  job: string
  instruction: string
  state: string
  waitingFor: string[]
  upstream: number[]
  activity: string
  total: number
  done: number
}
export type TeamProgress = {
  id: string
  goal: string
  state: string
  total: number
  done: number
  people: MemberWork[]
}
export const labels: Record<string, string> = {
  pending_approval: '待授权',
  running: '执行中',
  delivered: '待外部 AI 审查',
  review: '待你验收',
  closed: '已结束',
  blocked: '需要处理',
  rework: '等待重新派工',
  interrupted: '已中断',
  queued: '排队中',
  failed: '失败',
  stopped: '已停止',
  done: '已交付',
  approved: '已授权',
  approval: '操作审批',
  promoted: '已转正',
  installing: '正在安装',
  install_failed: '安装失败',
  waiting: '等上游',
  idle: '待分工',
}

export const focusTask = computed(
  () => data.teamTasks.find((t) => t.state === 'running') ?? data.teamTasks[0],
)
export function memberStatus(person: MemberWork) {
  if (person.activity.endsWith(' · 待批准')) return '等待授权'
  return person.state === 'running' ? '工作中' : labels[person.state] || person.state
}
export function memberStage(person: MemberWork) {
  if (person.waitingFor.length) return '等待' + person.waitingFor.join('、') + '交付'
  if (person.activity.endsWith(' · 待批准')) return '等待授权'
  if (person.activity.endsWith(' · 完成')) return '整理结果'
  const activity = person.activity.split(' · ')[0]
  if (activity === 'skill_read') return '查阅技能'
  if (activity === 'project_write') return '保存文件'
  if (activity === 'project_read') return '阅读文件'
  if (activity === 'project_list') return '检查目录'
  if (activity.includes(' / ')) return '调用 ' + activity.split(' / ').at(-1)
  return person.activity || memberStatus(person)
}
export function currentWork(task: TeamProgress) {
  const active = task.people.filter((p) => p.state === 'running')
  if (active.length) return active.map((p) => p.role + ' · ' + memberStage(p)).join('　')
  const waiting = task.people.find((p) => p.state === 'waiting' || p.state === 'queued')
  if (waiting) return waiting.role + ' · ' + memberStage(waiting)
  return task.people.map((p) => p.role).join('、')
}
// Show work in progress ahead of reviews when a permanent employee serves more than one team.
export const workByEmployee = computed(() => {
  const work = new Map<number, { task: TeamProgress; person: MemberWork }[]>()
  for (const task of data.teamTasks) {
    for (const person of task.people) {
      if (person.employee == null) continue
      const entries = work.get(person.employee) || []
      entries.push({ task, person })
      work.set(person.employee, entries)
    }
  }
  const rank = (state: string) =>
    state === 'running' ? 0 : ['waiting', 'queued'].includes(state) ? 1 : 2
  for (const entries of work.values())
    entries.sort((a, b) => rank(a.person.state) - rank(b.person.state))
  return work
})
