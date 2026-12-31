import type { Skill, Server, Connection } from './state'

export function connectionCategory(c: Connection) {
  if (c.kind === 'codex') return 'Codex'
  if (/deepseek|深度求索|\bds\b/i.test(c.name + ' ' + c.url + ' ' + (c.source_app || '')))
    return 'DeepSeek'
  if (c.source_app) return c.source_app
  if (/codex/i.test(c.name)) return 'Codex'
  if (c.models.length && c.models.every((id) => /^deepseek/i.test(id))) return 'DeepSeek'
  if (/^https:\/\/api\.openai\.com(?:\/|$)/i.test(c.url)) return 'OpenAI'
  return '其他'
}

type Rule = [string, RegExp]
const skills: Rule[] = [
  ['产品管理', /prd\b|prioritiz|product[- ]?manage|roadmap|user[- ]?stor|产品|需求|优先级/i],
  ['测试与质量', /test|quality|playwright|测试|质量/i],
  ['设计与前端', /frontend|figma|\bui\b|\bux\b|design|react\b|vue\b|前端|设计/i],
  ['数据分析', /sql|data|analytics|spreadsheet|数据|分析/i],
  ['开发与运维', /code|git|deploy|backend|debug|docker|开发|代码|运维/i],
  ['文档与写作', /doc|writ|pdf|slides|文档|写作|报告/i],
]
const servers: Rule[] = [
  ['时间与时区', /(?:^|[\s_/-])(?:mcp-server-time|time|timezone)(?:$|[\s_.-])|时区/i],
  ['研发协作', /git|issue|jira|linear|devops|研发/i],
  ['浏览器', /playwright|puppeteer|chrome|browser|浏览器/i],
  ['文件与文档', /file|drive|docs|notion|文件|文档/i],
  ['数据服务', /sql|postgres|redis|mongo|database|数据库/i],
  ['搜索与信息', /search|fetch|tavily|搜索/i],
  ['沟通协作', /slack|mail|lark|teams|飞书|钉钉|邮件/i],
]
const tools: Rule[] = [
  ['时间与时区', /^(get_current_time|convert_time|get_time_ago)$|\btime\s?zones?\b|时区/i],
  ['代码审查', /pull[_-]?request|merge[_-]?request|review|代码审查/i],
  ['任务与问题', /issue|task|ticket|todo|milestone|任务|工单/i],
  ['仓库与代码', /repo|commit|branch|code|git|release|仓库|分支/i],
  ['浏览器操作', /browser|page|navigate|screenshot|click|浏览器|网页/i],
  ['文件与文档', /file|directory|folder|document|sheet|文件|文档/i],
  ['数据查询', /sql|database|table|schema|数据库/i],
  ['消息与日程', /message|mail|calendar|event|channel|日程|消息/i],
  ['搜索与查询', /search|lookup|query|fetch|搜索|查询/i],
]
function match(rules: Rule[], name: string, description = '') {
  const find = (text: string) => rules.find(([, pattern]) => pattern.test(text))?.[0]
  return find(name) || find(description) || '未分类'
}
export const skillCategory = (s: Skill) => s.category || match(skills, s.name, s.description)
export const toolCategory = (t: Server['tools'][number]) => match(tools, t.name, t.description)
export function serverCategory(s: Server) {
  if (s.category) return s.category
  const group = match(servers, s.name, s.address)
  if (group !== '未分类') return group
  const kinds = new Set(s.tools.map(toolCategory))
  return kinds.size === 1 && kinds.has('时间与时区') ? '时间与时区' : group
}

type Tool = Server['tools'][number]
// These are display labels only. Tool IDs, descriptions sent to the model and grants stay intact.
const purposes = new Map<string, [string, string?]>([
  ['get_current_time', ['查询当地时间', '查询指定时区现在的日期和时间，例如东京现在几点。']],
  [
    'convert_time',
    ['跨时区换算', '把一个时区的时间换算成另一个时区的当地时间，例如从北京换算到纽约。'],
  ],
  [
    'get_time_ago',
    ['推算过去的时间', '在指定时区按天、小时、分钟或秒往前推算，例如查看伦敦 3 小时前的时间。'],
  ],
  ['list_issues', ['列出问题']],
  ['create_issue', ['新建问题']],
  ['review_pull_request', ['审查合并请求']],
  ['search_repositories', ['搜索代码仓库']],
  ['list_commits', ['查看提交记录']],
  ['get_file', ['获取文件']],
  ['read_file', ['读取文件']],
  ['read_text_file', ['读取文本文件']],
  ['write_file', ['写入文件']],
  ['edit_file', ['编辑文件']],
  ['list_directory', ['列出目录内容']],
  ['search_files', ['搜索文件']],
  ['browser_navigate', ['打开网页']],
  ['browser_take_screenshot', ['截取网页画面']],
  ['browser_click', ['点击网页元素']],
  ['fetch', ['获取网页内容']],
])
export function describeGrant(grant: string) {
  const title = purposes.get(grant.split(' / ').at(-1) || '')?.[0]
  return title ? title + '（' + grant + '）' : grant
}
export function toolPurpose(tool: Pick<Tool, 'name' | 'description'>) {
  const [title, explanation] = purposes.get(tool.name) ?? []
  return {
    title,
    text: explanation || tool.description.trim() || (title ? '' : '服务未提供工具说明'),
  }
}
export function servicePurpose(server: Pick<Server, 'tools'>) {
  const actions = new Set<string>()
  for (const tool of server.tools) {
    const { title } = toolPurpose(tool)
    const original = tool.description.trim().split(/[。\n]|\.\s/)[0]
    const label = title || original || tool.name
    actions.add(label.length > 36 ? label.slice(0, 36) + '…' : label)
    if (actions.size > 3) break
  }
  if (!actions.size) return '尚未同步工具，暂时无法说明用途。'
  return [...actions].slice(0, 3).join('、') + (actions.size > 3 ? '等' : '')
}
export function categoryNames(type: 'skill' | 'server', items: { category: string }[]) {
  return [
    ...new Set([
      ...(type === 'skill' ? skills : servers).map(([name]) => name),
      ...items.map((s) => s.category).filter(Boolean),
      '未分类',
    ]),
  ]
}
export function groups<T>(items: T[], category: (item: T) => string) {
  const map = new Map<string, T[]>()
  for (const item of items) {
    const label = category(item)
    if (!map.has(label)) map.set(label, [])
    map.get(label)!.push(item)
  }
  return Array.from(map, ([label, items]) => ({ label, items })).sort(
    (a, b) => Number(a.label === '未分类') - Number(b.label === '未分类'),
  )
}
