const fs = require('node:fs')
const { DatabaseSync } = require('node:sqlite')
const { homedir } = require('node:os')
const path = require('node:path')
const { randomUUID, createHash } = require('node:crypto')
const { parse } = require('smol-toml')
const { transaction } = require('../database/migrate.cjs')
const { check, endpoint, field } = require('./common.cjs')

const applications = {
  codex: ['Codex', 'currentProviderCodex'],
  claude: ['Claude Code', 'currentProviderClaude'],
  'claude-desktop': ['Claude Desktop', 'currentProviderClaudeDesktop'],
  opencode: ['OpenCode', 'currentProviderOpenCode'],
  gemini: ['Gemini CLI', 'currentProviderGemini'],
  grokbuild: ['Grok Build', 'currentProviderGrokBuild'],
  agy: ['Antigravity', 'currentProviderAntigravity'],
  openclaw: ['OpenClaw', 'currentProviderOpenClaw'],
  deepseek: ['DeepSeek Harness', 'currentProviderDeepSeek'],
}
const sourceId = (row) =>
  createHash('sha256')
    .update(JSON.stringify([row.app_type, row.id]))
    .digest('hex')
function decode(row) {
  const settings = JSON.parse(row.settings_config)
  const meta = JSON.parse(row.meta || '{}')
  const env = settings.env || {}
  const format = meta.apiFormat
  let name = field(row.name, '接口名称'),
    kind,
    url,
    token,
    models = []
  if (row.app_type === 'codex') {
    const cfg = parse(settings.config || '')
    const p = cfg.model_providers?.[cfg.model_provider]
    token = settings.auth?.OPENAI_API_KEY || p?.experimental_bearer_token
    if (!token && !p?.base_url && row.category === 'official') {
      const catalog = settings.modelCatalog?.models
      const names = [
        cfg.model || 'default',
        ...(Array.isArray(catalog) ? catalog.map((m) => m?.model || m?.slug || m?.id) : []),
      ].filter((m) => typeof m === 'string' && m.trim())
      return {
        name,
        kind: 'codex',
        url: '',
        models: [...new Set(names.map((m) => field(m, '模型')))],
      }
    }
    url =
      p?.base_url ||
      (cfg.model_provider === 'openai' || !cfg.model_provider ? 'https://api.openai.com/v1' : '')
    const wire = p?.wire_api || format || 'responses'
    if (['responses', 'openai_responses'].includes(wire)) kind = 'responses'
    if (['chat', 'openai_chat', 'openai_chat_completions'].includes(wire)) kind = 'chat'
    models = [cfg.model, ...(settings.modelCatalog?.models || []).map((m) => m.model || m.slug)]
  } else if (row.app_type === 'opencode' && settings.npm === '@ai-sdk/openai-compatible') {
    kind = 'chat'
    url = settings.options?.baseURL
    token = settings.options?.apiKey
    models = Object.keys(settings.models || {})
  } else if (
    ['openai_chat', 'openai_chat_completions', 'openai_responses'].includes(format) ||
    env.OPENAI_BASE_URL
  ) {
    kind = format === 'openai_responses' ? 'responses' : 'chat'
    if (env.OPENAI_BASE_URL) {
      url = env.OPENAI_BASE_URL
      token = env.OPENAI_API_KEY
      models = [env.OPENAI_MODEL]
    } else {
      url = env.ANTHROPIC_BASE_URL
      token = env.ANTHROPIC_API_KEY || env.ANTHROPIC_AUTH_TOKEN
      models = [env.ANTHROPIC_MODEL]
    }
  } else return null
  check(
    kind &&
      url &&
      typeof token === 'string' &&
      token.trim() &&
      !/^(?:\$\{|\{env:|PROXY_MANAGED|CC_SWITCH_PROXY)/i.test(token),
  )
  const base = endpoint(url).replace(
    kind === 'chat' ? /\/chat\/completions$/i : /\/responses$/i,
    '',
  )
  const names = [
    ...new Set(
      models.filter((m) => typeof m === 'string' && m.trim()).map((m) => field(m, '模型')),
    ),
  ]
  check(![name, base, ...names].some((v) => v.includes(token)))
  return { name, kind, url: base, models: names, token }
}
function readProviders(directory) {
  let source
  try {
    source = new DatabaseSync(path.join(directory, 'cc-switch.db'), {
      readOnly: true,
      allowExtension: false,
    })
    source.exec('PRAGMA query_only=ON; PRAGMA trusted_schema=OFF; PRAGMA busy_timeout=1500')
    const columns = source
      .prepare('PRAGMA table_info(providers)')
      .all()
      .map((r) => r.name)
    const extra = ['is_current', 'sort_index']
      .filter((k) => columns.includes(k))
      .map((k) => ',' + k)
      .join('')
    const rows = source
      .prepare('SELECT id,app_type,name,settings_config,meta,category' + extra + ' FROM providers')
      .all()
    let settings = {}
    try {
      settings = JSON.parse(fs.readFileSync(path.join(directory, 'settings.json'), 'utf8')) || {}
    } catch {
      /* Older versions only set is_current. */
    }
    for (const row of rows) {
      const [app, field] = Object.hasOwn(applications, row.app_type)
        ? applications[row.app_type]
        : [row.app_type, null]
      const selected = field && settings[field]
      const valid = selected && rows.some((x) => x.app_type === row.app_type && x.id === selected)
      row.app = app
      row.current = valid ? row.id === selected : !!row.is_current
    }
    return rows.sort(
      (a, b) =>
        Number(b.current) - Number(a.current) ||
        (a.sort_index ?? Infinity) - (b.sort_index ?? Infinity),
    )
  } catch {
    throw Error('未能读取 CC Switch，请选择包含 cc-switch.db 的目录，检查版本或稍后再试')
  } finally {
    source?.close()
  }
}
// Keep only short-lived selection handles. Re-read before import to prevent changing
// a destination or credential between preview and confirmation.
function importer(db, store, root = path.join(homedir(), '.cc-switch')) {
  let pending = new Map()
  const fingerprint = (row) => createHash('sha256').update(JSON.stringify(row)).digest('hex')
  const exists = (c, row) =>
    db
      .prepare(
        "SELECT 1 FROM connections WHERE source_provider=? OR (kind=? AND url=? AND (name=? OR kind='codex'))",
      )
      .get(sourceId(row), c.kind, c.url, c.name)
  function scan(directory = root) {
    pending.clear()
    const rows = readProviders(directory)
    const items = [],
      unavailable = []
    for (const row of rows) {
      const key = randomUUID()
      const meta = {
        app: row.app,
        current: row.current,
        official: row.category === 'official',
        key,
      }
      try {
        const value = decode(row)
        if (!value) {
          unavailable.push({ ...meta, name: row.name, reason: '暂不支持该应用的原生协议' })
          continue
        }
        const { token, ...publicInfo } = value
        const duplicate = !!exists(value, row)
        if (!duplicate)
          pending.set(key, { directory, digest: fingerprint(row), expires: Date.now() + 600000 })
        items.push({ ...publicInfo, ...meta, duplicate, hasSecret: !!token })
      } catch {
        unavailable.push({ ...meta, name: '不可导入的供应商', reason: '配置不完整或协议不兼容' })
      }
    }
    return { items, unavailable, skipped: unavailable.length }
  }
  function save(selected) {
    check(
      Array.isArray(selected) && selected.length && selected.length <= pending.size,
      '请重新扫描并选择接口',
    )
    const first = check(pending.get(selected[0].key), '请重新扫描')
    const latest = new Map(readProviders(first.directory).map((r) => [fingerprint(r), r]))
    const ids = transaction(db, () =>
      selected.map((item) => {
        const rec = pending.get(item.key)
        check(
          rec && rec.expires > Date.now() && latest.has(rec.digest),
          '配置已变化或预览已过期，请重新扫描',
        )
        const row = latest.get(rec.digest)
        const value = decode(row)
        check(!exists(value, row), '该连接已存在，请在接口管理中编辑')
        check(Array.isArray(item.models) && item.models.length > 0, '请填写模型名称')
        const id = store.saveConnection({ ...value, models: item.models })
        store.run(
          'UPDATE connections SET source_app=?,source_provider=? WHERE id=?',
          row.app,
          sourceId(row),
          id,
        )
        return id
      }),
    )
    pending.clear()
    return ids
  }
  return { scan, save }
}
module.exports = { importer }
