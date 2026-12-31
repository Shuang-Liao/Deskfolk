const { spawn } = require('node:child_process')
const path = require('node:path')
const { createInterface } = require('node:readline')
const { check, field, endpoint, bounded } = require('./common.cjs')
const protocol = '2025-06-18'
function cleanEnv() {
  const env = {}
  for (const name of [
    'SystemRoot',
    'ComSpec',
    'PATH',
    'PATHEXT',
    'TEMP',
    'TMP',
    'LOCALAPPDATA',
    'APPDATA',
    'USERPROFILE',
    'ProgramFiles',
    'ProgramFiles(x86)',
  ]) {
    if (process.env[name]) env[name] = process.env[name]
  }
  return env
}
function definition(data) {
  const local = data.kind === 'stdio'
  check(local || data.kind === 'http', 'MCP 连接类型无效')
  const address = local ? field(data.address, '程序路径', 2048) : endpoint(data.address)
  if (local)
    check(path.isAbsolute(address) && /\.exe$/i.test(address), '请填写可信 .exe 的绝对路径')
  const args = local ? data.args : []
  check(
    Array.isArray(args) && args.every((x) => typeof x === 'string' && x.length <= 4000),
    '参数须为字符串列表',
  )
  const envKey = local ? String(data.envKey || '') : ''
  check(
    !envKey || /^[A-Z][A-Z0-9_]*(?:TOKEN|KEY|SECRET|PASSWORD)$/i.test(envKey),
    '请使用以 TOKEN、KEY、SECRET 或 PASSWORD 结尾的变量名',
  )
  return { name: field(data.name, '服务名'), kind: data.kind, address, args, envKey }
}
function stdio(server, secret, signal) {
  const env = cleanEnv()
  if (secret) env[check(server.envKey, '请填写凭据环境变量名')] = secret
  const child = spawn(server.address, server.args, {
    cwd: path.dirname(server.address),
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'ignore'],
    env,
    signal,
  })
  const lines = createInterface({ input: child.stdout })
  let active,
    dead = false
  function fail() {
    dead = true
    active?.reject(Error('MCP 进程已停止'))
  }
  child.on('error', fail).on('exit', fail)
  child.stdin.on('error', fail)
  lines.on('line', (line) => {
    if (line.length > 4000000) {
      fail()
      child.kill()
      return
    }
    let message
    try {
      message = JSON.parse(line)
    } catch {
      return
    }
    if (message.method && message.id != null) {
      child.stdin.write(
        JSON.stringify({
          jsonrpc: '2.0',
          id: message.id,
          ...(message.method === 'ping'
            ? { result: {} }
            : { error: { code: -32601, message: 'Unsupported' } }),
        }) + '\n',
      )
    } else if (active && active.id === message.id) active.resolve(message)
  })
  return {
    send(message) {
      check(!dead, 'MCP 进程已退出')
      const reply =
        message.id &&
        new Promise((resolve, reject) => (active = { resolve, reject, id: message.id }))
      child.stdin.write(JSON.stringify(message) + '\n')
      return reply
    },
    close() {
      lines.close()
      child.stdin.end()
      child.kill()
    },
  }
}
function http(server, secret, signal) {
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  }
  if (secret) headers.Authorization = 'Bearer ' + secret
  return {
    async send(message) {
      const res = await fetch(server.address, {
        method: 'POST',
        headers,
        redirect: 'error',
        signal,
        body: JSON.stringify(message),
      })
      check(res.ok, 'MCP HTTP ' + res.status)
      const sid = res.headers.get('mcp-session-id')
      if (sid) headers['Mcp-Session-Id'] = sid
      if (!message.id) {
        await res.body?.cancel()
        return
      }
      for await (const result of require('./stream.cjs').events(res)) {
        if (result.id === message.id) return result
      }
      throw Error('MCP 未返回结果')
    },
    negotiated(version) {
      headers['MCP-Protocol-Version'] = version
    },
    close() {
      if (headers['Mcp-Session-Id'])
        fetch(server.address, {
          method: 'DELETE',
          headers,
          redirect: 'error',
          signal: AbortSignal.timeout(3000),
        }).catch(() => {})
    },
  }
}
async function connect(server, secret, abort, operation) {
  const signal = AbortSignal.any([abort, AbortSignal.timeout(90000)])
  signal.throwIfAborted()
  const transport = (server.kind === 'stdio' ? stdio : http)(server, secret, signal)
  let id = 0
  async function request(method, params) {
    signal.throwIfAborted()
    const message = { jsonrpc: '2.0', method, params, id: ++id }
    const result = await transport.send(message)
    check(result?.id === id && !result.error, 'MCP ' + method + ' 失败，请检查服务和权限')
    return result.result
  }
  try {
    const init = await request('initialize', {
      protocolVersion: protocol,
      capabilities: {},
      clientInfo: { name: 'deskfolk', version: '1' },
    })
    check(init.protocolVersion, '服务未完成 MCP 初始化')
    transport.negotiated?.(init.protocolVersion)
    await transport.send({ jsonrpc: '2.0', method: 'notifications/initialized' })
    const tools = []
    let cursor
    do {
      const page = await request('tools/list', cursor ? { cursor } : {})
      for (const t of page.tools) {
        check(t.inputSchema && t.inputSchema.type === 'object', '工具参数格式不受支持')
        tools.push({
          name: field(t.name, '工具名', 128),
          description: bounded(String(t.description || ''), 1500),
          inputSchema: t.inputSchema,
          readOnly: t.annotations?.readOnlyHint === true && t.annotations?.destructiveHint !== true,
        })
      }
      cursor = page.nextCursor
      check(tools.length <= 512 && id <= 32, '工具数量过多')
    } while (cursor)
    check(new Set(tools.map((t) => t.name)).size === tools.length, '服务返回了重复工具名')
    return operation ? await operation(tools, request) : tools
  } finally {
    transport.close()
  }
}
module.exports = { connect, definition, cleanEnv }
