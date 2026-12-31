function check(value, message) {
  if (!value) throw Error(message)
  return value
}
const string = { type: 'string', minLength: 1, maxLength: 8000 }
const key = { type: 'string', pattern: '^[a-zA-Z0-9_-]{1,80}$', maxLength: 80 }
const number = { type: 'integer', minimum: 1 }
const object = (properties, required = []) => ({
  type: 'object',
  additionalProperties: false,
  properties,
  required,
})
const list = (items, minItems = 0) => ({
  type: 'array',
  items,
  minItems,
  maxItems: 32,
})
const member = object(
  {
    key,
    role: string,
    name: string,
    prompt: string,
    employeeId: number,
    modelRef: string,
    skills: list(number),
    tools: list(string),
  },
  ['key', 'role'],
)
const job = object({ key, member: key, instruction: string, dependsOn: list(key) }, [
  'key',
  'member',
  'instruction',
])
const install = object(
  {
    candidate: key,
    members: list(key, 1),
    purpose: string,
    tools: list(string),
  },
  ['candidate', 'members', 'purpose'],
)
const task = { taskId: key }
const edit = { ...task, revision: number, requestId: key }
const specs = [
  ['catalog', '列出可用模型、默认模型、正式员工、技能和工具，组队前先查询。', object({})],
  [
    'search_resources',
    '先用 query 输入不含项目数据的通用关键词，查本地和 GitHub 高星候选。再用 repo (owner/name) 查询具体技能或 MCP 安装候选。npm 或 pypi 需同时填 packageName 和 bin（入口命令名称）。仅查询，不安装。',
    object(
      {
        kind: {
          type: 'string',
          pattern: '^(skill|exe|npm|pypi)$',
          maxLength: 8,
        },
        query: string,
        repo: string,
        packageName: string,
        bin: string,
      },
      ['kind'],
    ),
  ],
  [
    'submit_task',
    '按目标创建团队，提交后等待 Studio 用户批准。任务独立执行。每次新请求用唯一 requestId，重试复用原值。workspace 省略时不访问项目。成员和分工的 key 各自唯一。',
    object(
      {
        requestId: key,
        goal: string,
        workspace: { type: ['string', 'null'], maxLength: 2048 },
        members: list(member, 1),
        assignments: list(job, 1),
        installs: list(install),
      },
      ['requestId', 'goal', 'members', 'assignments'],
    ),
  ],
  ['list_tasks', '重连后查询本客户端的任务。按最近更新排序。', object({ before: number })],
  ['get_task', '查询团队、分工进度、版本和阻塞原因。', object(task, ['taskId'])],
  [
    'get_results',
    '获取各员工已交付的实际结果、文件变动和错误。按分工记录 id 翻页。',
    object({ ...task, after: number }, ['taskId']),
  ],
  [
    'assign',
    '向本任务现有成员追加分工或返工。使用新的分工 key，保留原会话。',
    object({ ...edit, assignments: list(job, 1) }, [...Object.keys(edit), 'assignments']),
  ],
  [
    'request_review',
    '审查员工交付后向用户提交汇总，等待用户最终验收。用 replacements 逐项说明哪个已完成的新分工替代了同一员工失败或受阻的旧分工。',
    object(
      {
        ...edit,
        summary: string,
        replacements: list(
          object({ previous: key, replacement: key }, ['previous', 'replacement']),
        ),
      },
      [...Object.keys(edit), 'summary'],
    ),
  ],
  ['stop_work', '停止任务中未完成的工作，保留团队、文件和历史。', object(edit, Object.keys(edit))],
]
const tools = specs.map(([name, description, inputSchema]) => ({
  name: 'studio_' + name,
  description,
  inputSchema,
}))
function validate(schema, value, at = 'arguments') {
  const type =
    value === null
      ? 'null'
      : Array.isArray(value)
        ? 'array'
        : Number.isSafeInteger(value)
          ? 'integer'
          : typeof value
  const ok = (condition) => check(condition, '参数无效：' + at)
  ok([schema.type].flat().includes(type))
  if (type === 'object') {
    ok(schema.required.every((k) => Object.hasOwn(value, k)))
    for (const [k, v] of Object.entries(value)) {
      ok(Object.hasOwn(schema.properties, k))
      validate(schema.properties[k], v, at + '.' + k)
    }
  } else if (type === 'array') {
    ok(value.length >= schema.minItems && value.length <= schema.maxItems)
    value.forEach((v, i) => validate(schema.items, v, at + '[' + i + ']'))
  } else if (type === 'string') {
    ok(value.trim().length > 0 && value.length <= schema.maxLength && !value.includes('\0'))
    if (schema.pattern) ok(new RegExp(schema.pattern).test(value))
  } else if (type === 'integer') ok(value >= schema.minimum)
}
function validateCall(name, args) {
  const tool = check(
    tools.find((t) => t.name === name),
    '未知工具',
  )
  validate(tool.inputSchema, args)
}
function protocol(call) {
  let initialized = false
  return async function respond(req) {
    const { id, method, params } = req ?? {}
    const error = (code, message) => ({
      jsonrpc: '2.0',
      id: id ?? null,
      error: { code, message },
    })
    const result = (value) => ({ jsonrpc: '2.0', id, result: value })
    if (req?.jsonrpc !== '2.0' || typeof method !== 'string')
      return error(-32600, 'Invalid Request')
    if (id === undefined) return
    if (method === 'ping') return result({})
    if (method === 'initialize') {
      const versions = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']
      initialized = true
      return result({
        protocolVersion: versions.includes(params?.protocolVersion)
          ? params.protocolVersion
          : versions[0],
        capabilities: { tools: {} },
        serverInfo: { name: 'deskfolk-studio', version: '1.0.0' },
        instructions:
          '你负责分析用户目标、按角色分工。先查 studio_catalog，提交后按 taskId 查询和收集成果。用户在 Studio 内授权和最终验收。',
      })
    }
    if (!initialized) return error(-32002, 'Not initialized')
    if (method === 'tools/list') return result({ tools })
    if (method !== 'tools/call') return error(-32601, 'Method not found')
    const { name, arguments: args = {} } = params ?? {}
    try {
      validateCall(name, args)
    } catch (e) {
      return error(-32602, e.message)
    }
    try {
      const output = await call(name, args)
      return result({
        content: [{ type: 'text', text: JSON.stringify(output) }],
        structuredContent: output,
      })
    } catch (e) {
      return result({
        isError: true,
        content: [{ type: 'text', text: e.message }],
      })
    }
  }
}
module.exports = { tools, validateCall, protocol }
