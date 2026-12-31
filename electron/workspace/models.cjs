const { check, endpoint } = require('./common.cjs')

const allowed = ['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max']
const deepSeek = (url) => url && new URL(url).hostname === 'api.deepseek.com'
function levels(c, advertised) {
  if (Array.isArray(advertised)) {
    const items = advertised.filter((v) => allowed.includes(v))
    if (deepSeek(c.url)) items.unshift('none')
    return [...new Set(items)]
  }
  if (deepSeek(c.url)) return ['none', 'low', 'high', 'max']
  if (c.kind === 'codex') return ['low', 'medium', 'high', 'xhigh']
}
function effort(c, model, value) {
  const preference = JSON.parse(c.preferences || '{}')[model]
  const selected = value ?? preference?.effort ?? ''
  check(
    selected === '' || (levels(c, preference?.levels) || allowed).includes(selected),
    '此模型不支持所选推理档位，请更换档位或选择服务商默认',
  )
  return selected
}
function preferences(c, models, settings) {
  const entries = []
  for (const model of models) {
    const info = settings?.[model]
    const supported = levels(c, info?.levels)
    const selected = info?.effort || ''
    check(!selected || (supported || allowed).includes(selected), '请检查模型默认推理档位')
    if (supported || selected) entries.push([model, { levels: supported, effort: selected }])
  }
  return JSON.stringify(Object.fromEntries(entries))
}
function normalizeModels(rows, c, token) {
  check(Array.isArray(rows), '服务未返回有效模型列表，可手动填写模型 ID')
  const models = new Map()
  for (const row of rows) {
    const name = typeof row === 'string' ? row : row?.id || row?.model
    if (typeof name !== 'string') continue
    const id = name.trim()
    if (!id || id.length > 200 || /[\x00-\x1f,，]/.test(id) || (token && id.includes(token)))
      continue
    const advertised =
      row.effort?.supported_levels ??
      row.supported_reasoning_efforts ??
      row.supportedReasoningEfforts?.map?.((x) => x.reasoningEffort || x) ??
      row.reasoning?.supported_efforts
    const supported = levels(c, advertised)
    models.set(id, { id, levels: supported })
  }
  check(models.size, '未找到可选模型，可手动填写模型 ID')
  return [...models.values()]
}
async function discover(d, store, vault, signal, cwd) {
  signal = AbortSignal.any([signal, AbortSignal.timeout(20000)])
  if (d.kind === 'codex') {
    const rows = await require('./providers.cjs').codex({ cwd, signal, listOnly: true })
    return normalizeModels(
      rows.map((m) => ({ ...m, id: m.model || m.id })),
      { kind: 'codex' },
    )
  }
  check(['chat', 'responses'].includes(d.kind), '请选择有效的接入方式')
  const url = endpoint(d.url)
  let token = d.clear ? '' : d.token?.trim() || ''
  if (!token && d.id && !d.clear) {
    const old = store.connection(d.id)
    if (old.secret) {
      check(
        old.url === url && old.kind === d.kind,
        '地址或协议已变更，请重新输入密钥或选择清除密钥',
      )
      token = vault.reveal(old.secret)
    }
  }
  let res
  try {
    res = await fetch(url + '/models', {
      headers: token ? { Authorization: 'Bearer ' + token } : {},
      redirect: 'error',
      signal,
    })
  } catch {
    throw Error(
      signal.aborted
        ? '获取模型超时，请稍后重试'
        : '无法获取模型，请检查地址和网络，服务不能重定向',
    )
  }
  if (!res.ok) {
    await res.body?.cancel()
    const hint = [401, 403].includes(res.status)
      ? '请检查 API Key 和读取模型的权限'
      : res.status === 429
        ? '请求过于频繁，请稍后重试'
        : '请检查 Base URL 或手动填写模型 ID'
    throw Error('HTTP ' + res.status + ' · ' + hint)
  }
  let body
  try {
    const chunks = []
    let size = 0
    for await (const chunk of res.body) {
      size += chunk.length
      if (size > 4 * 1024 * 1024) throw Error()
      chunks.push(chunk)
    }
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw Error('模型列表过大或格式无效，可手动填写模型 ID')
  }
  return normalizeModels(body?.data ?? body?.models ?? body, { url, kind: d.kind }, token)
}
function applyEffort(body, c, value) {
  if (!value) return
  if (c.kind === 'responses') body.reasoning = { effort: value }
  else if (deepSeek(c.url)) {
    body.thinking = { type: value === 'none' ? 'disabled' : 'enabled' }
    if (value !== 'none') body.reasoning_effort = value
  } else body.reasoning_effort = value
}
module.exports = { discover, effort, preferences, applyEffort }
