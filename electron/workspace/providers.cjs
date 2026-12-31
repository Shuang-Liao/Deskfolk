const { check } = require('./common.cjs')
const { Rpc, locate } = require('../codex/rpc.cjs')
const { cleanEnv } = require('./mcp.cjs')
const fs = require('node:fs')
const path = require('node:path')

const { applyEffort } = require('./models.cjs')
const { events, post } = require('./stream.cjs')
function countUsage(value) {
  if (!value) return null
  const input = value.prompt_tokens ?? value.input_tokens ?? value.inputTokens ?? 0
  const output = value.completion_tokens ?? value.output_tokens ?? value.outputTokens ?? 0
  const total = value.total_tokens ?? value.totalTokens ?? input + output
  return [input, output, total].every((v) => Number.isSafeInteger(v) && v >= 0)
    ? { input, output, total }
    : null
}
async function api({
  connection: c,
  secret,
  model,
  effort,
  system,
  messages,
  tools,
  delta,
  invoke,
  signal,
  usage,
  progress,
}) {
  const responses = c.kind === 'responses'
  const url = c.url + (responses ? '/responses' : '/chat/completions')
  const headers = { 'Content-Type': 'application/json' }
  if (secret) headers.Authorization = 'Bearer ' + secret
  const input = [...messages]
  const specs = tools.map(({ name, description, inputSchema }) => {
    const spec = { name, description, parameters: inputSchema }
    return responses
      ? { type: 'function', ...spec, strict: false }
      : { type: 'function', function: spec }
  })
  for (let round = 0; round < 12; round++) {
    const body = {
      model,
      stream: true,
      ...(responses
        ? { instructions: system, input }
        : { messages: [{ role: 'system', content: system }, ...input] }),
    }
    applyEffort(body, c, effort)
    if (specs.length) body.tools = specs
    if (!responses && usage) body.stream_options = { include_usage: true }
    if (responses) body.store = false
    const send = () =>
      post(
        url,
        { method: 'POST', headers, body: JSON.stringify(body), signal, redirect: 'error' },
        { retry: round === 0, progress },
      )
    let res
    try {
      res = await send()
    } catch (e) {
      if (!body.stream_options || !/^HTTP (400|422) /.test(e.message)) throw e
      delete body.stream_options
      res = await send()
    }
    let stats
    const calls = [],
      output = []
    let content = '',
      reasoning = '',
      completed = false
    for await (const item of events(res)) {
      check(
        !item.error && !['error', 'response.failed', 'response.incomplete'].includes(item.type),
        '模型服务返回错误或未完成',
      )
      stats = countUsage(item.response?.usage || item.usage) || stats
      let part = ''
      if (responses) {
        if (item.type === 'response.output_text.delta') part = item.delta
        if (item.type === 'response.output_item.done') output.push(item.item)
        const result = item.response || item
        if (item.type === 'response.completed' || item.output) {
          completed = true
          if (result.output) output.splice(0, output.length, ...result.output)
          if (!content)
            part = output
              .flatMap((o) => o.content || [])
              .map((c) => c.text || '')
              .join('')
        }
      } else {
        const ch = item.choices?.[0]
        if (!ch) continue
        const d = ch.delta || ch.message || {}
        part = d.content || ''
        if (d.reasoning_content && !reasoning) progress?.('模型正在推理')
        reasoning += d.reasoning_content || ''
        if (ch.finish_reason === 'length' || ch.finish_reason === 'content_filter')
          throw Error('模型提前终止输出')
        if (ch.finish_reason || ch.message) completed = true
        for (const [i, t] of (d.tool_calls || []).entries()) {
          const key = t.index ?? i
          check(Number.isInteger(key) && key >= 0 && key < 16, '工具索引无效')
          const entry = (calls[key] ??= { id: '', name: '', args: '' })
          if (t.id) entry.id = t.id
          entry.name += t.function?.name || ''
          entry.args += t.function?.arguments || ''
        }
      }
      if (part) {
        content += part
        delta(part)
      }
    }
    if (stats) usage?.(stats)
    check(completed, '响应意外中断，请检查网络后重试')
    if (responses) {
      input.push(...output)
      for (const o of output)
        if (o.type === 'function_call')
          calls.push({ id: o.call_id, name: o.name, args: o.arguments })
    }
    if (!calls.length) {
      check(content, '模型未返回文本')
      return
    }
    check(calls.length <= 16, '单轮工具请求过多')
    if (!responses)
      input.push({
        role: 'assistant',
        content: content || null,
        ...(reasoning ? { reasoning_content: reasoning } : {}),
        tool_calls: calls.map((t) => ({
          type: 'function',
          id: t.id,
          function: { name: t.name, arguments: t.args },
        })),
      })
    for (const t of calls) {
      signal.throwIfAborted()
      let args
      try {
        args = JSON.parse(t.args || '{}')
      } catch {
        throw Error('模型返回的工具参数格式错误')
      }
      const result = await invoke(t.name, args, t.id)
      input.push(
        responses
          ? { type: 'function_call_output', call_id: t.id, output: result }
          : { role: 'tool', tool_call_id: t.id, content: result },
      )
    }
  }
  throw Error('已达到单次任务工具轮数上限')
}

// Each turn gets an ephemeral thread. Only the application's selected history is replayed.
async function codex({
  cwd,
  model,
  effort,
  listOnly,
  system,
  messages,
  tools,
  delta,
  invoke,
  signal,
  usage,
}) {
  fs.mkdirSync(cwd, { recursive: true })
  const flags = [
    'view_image',
    'image_generation',
    'shell_tool',
    'unified_exec',
    'apps',
    'plugins',
    'hooks',
    'multi_agent',
    'memories',
    'skill_mcp_dependency_install',
    'js_repl',
    'code_mode',
    'goals',
    'tool_suggest',
  ]
    .flatMap((k) => ['-c', 'features.' + k + '=false'])
    .concat([
      '-c',
      'features.skip_host_skill_discovery=true',
      '-c',
      'skills.bundled.enabled=false',
      '-c',
      'web_search="disabled"',
      '-c',
      'mcp_servers={}',
      '-c',
      'project_doc_max_bytes=0',
      '-c',
      'notify=[]',
    ])
  const env = cleanEnv()
  if (process.env.CODEX_HOME) env.CODEX_HOME = process.env.CODEX_HOME
  let rpc
  const stop = () => rpc?.stop()
  signal.addEventListener('abort', stop, { once: true })
  try {
    signal.throwIfAborted()
    let config
    const blocked = new Set()
    for (let attempt = 0; attempt < 3; attempt++) {
      signal.throwIfAborted()
      rpc = new Rpc(locate(), cwd, { env, flags })
      await rpc.init()
      config = (await rpc.request('config/read', { cwd })).config
      const active = Object.entries(config.mcp_servers || {}).filter(([, s]) => s.enabled !== false)
      const discovered = await rpc.request('skills/list', { cwds: [cwd], forceReload: true })
      const external = discovered.data.flatMap((d) => d.skills).filter((s) => s.scope !== 'system')
      check(discovered.data.length, '无法验证技能隔离')
      if (!active.length && !external.some((s) => s.enabled)) break
      check(attempt < 2, '无法隔离本机 Codex 的外部技能或 MCP，已停止')
      for (const [name] of active) {
        check(/^[\w-]+$/.test(name), '无法隔离全局 MCP 服务名称')
        flags.push('-c', 'mcp_servers.' + name + '.enabled=false')
      }
      if (external.some((s) => s.enabled)) {
        for (const s of external) blocked.add(check(s.path, '无法确认外部技能路径'))
        // Override only this app-server process, never the user's config or login.
        flags.push(
          '-c',
          'skills.config=[' +
            [...blocked]
              .map((file) => '{path=' + JSON.stringify(file) + ',enabled=false}')
              .join(',') +
            ']',
        )
      }
      stop()
    }
    for (const k of ['view_image', 'shell_tool', 'apps', 'plugins', 'multi_agent', 'hooks'])
      check(config.features?.[k] === false, '本机 Codex 不支持当前隔离要求')
    signal.throwIfAborted()
    const auth = await rpc.request('account/read', { refreshToken: false })
    check(auth.account || auth.requiresOpenaiAuth === false, '请先在本机登录 Codex')
    if (listOnly) {
      const rows = []
      let cursor
      do {
        const page = await rpc.request('model/list', { includeHidden: false, cursor })
        rows.push(...page.data)
        cursor = page.nextCursor
        check(rows.length <= 10000 && (!cursor || page.data.length), 'Codex 模型列表异常')
      } while (cursor)
      return rows
    }
    const opts = {
      cwd,
      ephemeral: true,
      sandbox: 'read-only',
      approvalPolicy: 'never',
      developerInstructions: system,
      dynamicTools: tools.map(({ name, description, inputSchema }) => ({
        name,
        description,
        inputSchema,
      })),
    }
    if (model !== 'default') opts.model = model
    else if (auth.account) {
      // "default" tracks the signed-in account's advertised default, not an unrelated CLI override.
      const models = (await rpc.request('model/list', { includeHidden: false })).data
      const preferred = models.find((m) => m.isDefault)
      if (preferred?.model) opts.model = preferred.model
    }
    const start = await rpc.request('thread/start', opts)
    const threadId = start.thread.id
    check(start.sandbox?.type === 'readOnly' && !start.sandbox.networkAccess, 'Codex 沙箱验证失败')
    const mcp = await rpc.request('mcpServerStatus/list', { threadId })
    check(
      !mcp.nextCursor && mcp.data.every((s) => s.runtimeStatus === 'disabled'),
      '无法隔离原生 MCP，已停止',
    )
    let stats
    await new Promise((resolve, reject) => {
      let received = false,
        turnId = ''
      rpc.once('disconnect', (reason) => reject(Error(reason)))
      rpc.on('request', async (m) => {
        const p = m.params || {}
        if (
          m.method !== 'item/tool/call' ||
          p.threadId !== threadId ||
          !p.callId ||
          !turnId ||
          p.turnId !== turnId
        ) {
          rpc.write({ id: m.id, error: { code: -32601, message: 'Denied' } })
          return
        }
        let text,
          success = true
        try {
          text = await invoke(p.tool, p.arguments, p.callId)
        } catch (e) {
          text = e.message
          success = false
        }
        rpc.write({ id: m.id, result: { success, contentItems: [{ type: 'inputText', text }] } })
      })
      rpc.on('event', (method, p) => {
        if (p?.threadId !== threadId) return
        if (method === 'thread/tokenUsage/updated') stats = countUsage(p.tokenUsage?.total) || stats
        if (method === 'turn/started') turnId = p.turn.id
        if (method === 'item/agentMessage/delta') {
          received = true
          try {
            delta(p.delta)
          } catch (e) {
            reject(e)
          }
        }
        if (
          method === 'item/completed' &&
          p.item?.type === 'agentMessage' &&
          !received &&
          p.item.text
        ) {
          received = true
          try {
            delta(p.item.text)
          } catch (e) {
            reject(e)
          }
        }
        if (method === 'turn/completed') {
          if (stats) usage?.(stats)
          if (p.turn.status === 'completed' && received) resolve()
          else {
            const msg = p.turn.error?.message || ''
            reject(
              Error(
                /model_not_found|model.+not supported/i.test(msg)
                  ? '当前 Codex 账号不支持所选模型，请使用 default 或可用的模型 ID'
                  : /quota|usage_limit/i.test(msg)
                    ? 'Codex 额度不足'
                    : 'Codex 未完成回复，请核对登录、模型或额度',
              ),
            )
          }
        }
      })
      const text =
        '以下为本会话的历史与当前请求，最后一条用户消息是当前任务。\n' + JSON.stringify(messages)
      rpc
        .request('turn/start', {
          threadId,
          ...(effort ? { effort } : {}),
          input: [{ type: 'text', text, text_elements: [] }],
        })
        .then((r) => {
          turnId = r.turn.id
        }, reject)
    })
  } finally {
    signal.removeEventListener('abort', stop)
    stop()
  }
}
async function generate(opts) {
  const signal = AbortSignal.any([opts.signal, AbortSignal.timeout(opts.timeoutMs ?? 300000)])
  try {
    return await (opts.connection.kind === 'codex' ? codex : api)({ ...opts, signal })
  } catch (e) {
    if (signal.aborted && !opts.signal.aborted) throw Error('回复超时，请稍后重试')
    throw e
  }
}
module.exports = { generate, api, events, codex }
