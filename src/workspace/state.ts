import { reactive, ref } from 'vue'
export type Employee = {
  id: number
  name: string
  role: string
  prompt: string
  style: number
  model: string
  effort: string
  connection: number | null
  skills: number[]
  grants: string[]
}
export type ModelSettings = { levels?: string[]; effort?: string }
export type Connection = {
  preferences: Record<string, ModelSettings>
  source_app?: string | null
  id: number
  name: string
  kind: string
  models: string[]
  url: string
  enabled: number
  hasSecret: boolean
}
export type Server = {
  category: string
  id: number
  name: string
  address: string
  kind: string
  args: string[]
  envKey: string
  trusted: string[]
  tools: { name: string; description: string; readOnly: boolean }[]
  hasSecret: boolean
}
export type Skill = {
  category: string
  name: string
  id: number
  description: string
  source: string
  version: string
}
export type Thread = {
  summarized_through: number
  id: number
  employee: number
  project: number | null
  title: string
  model: string
  effort: string
  connection: number | null
  connection_name: string
  directory: string | null
}
export type ToolRun = {
  id: number
  name: string
  state: string
  message: number
  elapsed: number | null
}
export type Message = {
  tokens?: { input: number; output: number; total: number } | null
  id: number
  role: string
  content: string
  state: string
}
export type Snapshot = {
  staff: Employee[]
  connections: Connection[]
  servers: Server[]
  skills: Skill[]
  copies: { employee: number; skill: number }[]
  threads: Thread[]
  activeProject: number | null
  projects: { id: number; path: string }[]
  busy: number[]
  teamTasks: import('./teamProgress').TeamProgress[]
}
export const data = reactive<Snapshot>({
  staff: [],
  connections: [],
  servers: [],
  skills: [],
  copies: [],
  threads: [],
  projects: [],
  activeProject: null,
  busy: [],
  teamTasks: [],
})
export function projectName(path: string) {
  const name = path.split(/[\\/]/).pop() || path
  return data.projects.some((p) => p.path !== path && p.path.split(/[\\/]/).pop() === name)
    ? path
    : name
}
export const notice = ref('')
let timer = 0
export function toast(s: string) {
  notice.value = s
  clearTimeout(timer)
  timer = window.setTimeout(() => (notice.value = ''), 5400)
}
export async function call<T = void>(op: string, payload: unknown = {}): Promise<T> {
  const result = await window.studio!.workspace!.call(op, JSON.parse(JSON.stringify(payload)))
  if (result.error) throw Error(result.error)
  return result.value as T
}
let snapshotVersion = 0
export async function refresh() {
  const version = ++snapshotVersion
  const next = await call<Snapshot>('snapshot')
  if (version === snapshotVersion) Object.assign(data, next)
}
export const error = (e: unknown) => toast(e instanceof Error ? e.message : String(e))
export function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v))
}
export const templates = [
  {
    role: '产品经理',
    prompt:
      '你是一位产品经理。先澄清目标用户、问题、业务约束和成功标准。把需求分解成用户故事、优先级与可验证的验收条件。在需求文档中区分已确认事实、假设和待决事项。',
    skills: ['create-prd', 'prioritization-frameworks'],
  },
  {
    role: '前端工程师',
    prompt:
      '你是一位前端工程师。先理解现有技术栈和交互规范，给出组件边界和状态流转。关注可访问性、响应式布局和异常状态。逐项说明改动与验证结果。',
    skills: ['frontend-design'],
  },
  {
    role: '测试工程师',
    prompt:
      '你是一位测试工程师。根据需求逐条整理前置条件、测试步骤、预期结果与风险等级，覆盖正常、边界、错误和权限场景。明确区分计划测试与已执行测试。',
    skills: ['test-scenarios'],
  },
  {
    role: '架构师',
    prompt:
      '你是一位系统架构师。以业务目标和既有系统为出发点，分析组件职责、接口契约、数据一致性、可观测性和演进方案，说明各方案的适用条件与取舍。',
    skills: [],
  },
  {
    role: '工业诊断专家',
    prompt:
      '你是一位工业设备诊断顾问。核实设备类型、量纲、时间窗口、工况和传感器质量。列出异常证据、可能原因及进一步验证步骤。标明不确定性，不代替现场安全评估。',
    skills: [],
  },
]
