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
  ['研发协作', /git|issue|jira|linear|devops|研发/i],
  ['浏览器', /playwright|puppeteer|chrome|browser|浏览器/i],
  ['文件与文档', /file|drive|docs|notion|文件|文档/i],
  ['数据服务', /sql|postgres|redis|mongo|database|数据库/i],
  ['搜索与信息', /search|fetch|tavily|搜索/i],
  ['沟通协作', /slack|mail|lark|teams|飞书|钉钉|邮件/i],
]
const tools: Rule[] = [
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
export const serverCategory = (s: Server) => s.category || match(servers, s.name, s.address)
export const toolCategory = (t: Server['tools'][number]) => match(tools, t.name, t.description)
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
