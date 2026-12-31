const { spawn, execFileSync } = require('node:child_process')
const path = require('node:path')
const fs = require('node:fs')
const readline = require('node:readline')
const { EventEmitter } = require('node:events')
const { homedir } = require('node:os')
function locate() {
  const paths = []
  if (process.resourcesPath && __dirname.includes('app.asar'))
    paths.push(path.join(process.resourcesPath, 'codex-cli', 'bin', 'codex.exe'))
  else
    paths.push(
      path.resolve(
        __dirname,
        '../../tools/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe',
      ),
    )
  if (fs.existsSync(paths[0])) return paths[0]
  const npmRoot = path.join(process.env.APPDATA || homedir(), 'npm', 'node_modules', '@openai')
  for (const root of [npmRoot, path.join(npmRoot, 'codex', 'node_modules', '@openai')])
    paths.push(path.join(root, 'codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe'))
  paths.push(process.env.CODEX_APP_RUNTIME_CLI_PATH)
  // AppX installation paths change on updates. Never run a codex.cmd or a repo-local binary.
  try {
    const file = path.join(
      process.env.SystemRoot,
      'System32',
      'WindowsPowerShell',
      'v1.0',
      'powershell.exe',
    )
    const dir = execFileSync(
      file,
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        '(Get-AppxPackage -Name OpenAI.Codex | Select-Object -First 1).InstallLocation',
      ],
      { encoding: 'utf8', windowsHide: true, timeout: 5500 },
    ).trim()
    if (dir) paths.push(path.join(dir, 'app', 'resources', 'codex.exe'))
  } catch {}
  const vendor = path.join(
    process.env.APPDATA || homedir(),
    'npm',
    'node_modules',
    '@openai',
    'codex',
  )
  for (const base of [vendor, path.join(vendor, 'node_modules', '@openai', 'codex-win32-x64')])
    paths.push(path.join(base, 'vendor', 'x86_64-pc-windows-msvc', 'codex', 'codex.exe'))
  for (const dir of (process.env.PATH || '').split(';'))
    if (path.isAbsolute(dir)) paths.push(path.join(dir, 'codex.exe'))
  const exe = paths.find(
    (p) =>
      p && path.isAbsolute(p) && path.basename(p).toLowerCase() === 'codex.exe' && fs.existsSync(p),
  )
  if (!exe) throw Error('未找到 codex.exe。请安装并登录 Codex 桌面版后重试。')
  return exe
}
class Rpc extends EventEmitter {
  constructor(exe, cwd, options = {}) {
    super()
    this.seq = 0
    this.pending = new Map()
    const env = { ...(options.env || process.env) }
    for (const k of Object.keys(env))
      if (
        /^CODEX_(THREAD_ID|SESSION_ID|TOOL_CALL_ID|MCP_PARENT.*|INTERNAL_ORIGINATOR_OVERRIDE|APP_TOOLS_PIPE_PATH|WINDOWS_REGISTERED_CORE|WINDOWS_SANDBOX_PACKAGE_FAMILY|APP_RUNTIME_CLI_PATH|TASK_WORKSPACE_VERIFYING_IDENTITY)$/.test(
          k,
        )
      )
        delete env[k]
    // Process-local selection. Keep user and project configuration untouched.
    this.child = spawn(
      exe,
      ['-c', 'windows.sandbox="mxc"', ...(options.flags || []), 'app-server', '--stdio'],
      {
        windowsHide: true,
        cwd: cwd || path.dirname(exe),
        env,
        stdio: ['pipe', 'pipe', 'ignore'],
      },
    )
    this.child.once('error', (e) => this.closed(e.message))
    this.child.once('exit', (c) => this.closed('Codex 连接关闭 (' + c + ')'))
    this.child.stdin.on('error', (e) => this.closed(e.message))
    this.rl = readline.createInterface({ input: this.child.stdout, crlfDelay: Infinity })
    this.rl.on('line', (line) => {
      let m
      try {
        m = JSON.parse(line)
      } catch {
        return
      }
      if (m.method) {
        if (m.id != null) this.emit('request', m)
        else this.emit('event', m.method, m.params || {})
        return
      }
      const p = this.pending.get(m.id)
      if (!p) return
      this.pending.delete(m.id)
      clearTimeout(p.timer)
      if (m.error) p.reject(Error(m.error.message))
      else p.resolve(m.result)
    })
  }
  closed(reason) {
    if (this.dead) return
    this.dead = true
    for (const p of this.pending.values()) {
      clearTimeout(p.timer)
      p.reject(Error(reason))
    }
    this.pending.clear()
    this.emit('disconnect', reason)
  }
  write(m) {
    if (this.dead) throw Error('请重新连接 Codex')
    this.child.stdin.write(JSON.stringify(m) + '\n')
  }
  request(method, params = {}, timeout = 30000) {
    if (this.dead) return Promise.reject(Error('Codex 已断开'))
    return new Promise((resolve, reject) => {
      const id = ++this.seq
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(Error(method + ' 超时，请核对会话状态后再操作'))
      }, timeout)
      this.pending.set(id, { resolve, reject, timer })
      this.write({ method, id, params })
    })
  }
  async init() {
    const result = await this.request('initialize', {
      clientInfo: { name: 'deskfolk', title: 'Deskfolk', version: '0.3.0' },
      capabilities: { experimentalApi: true },
    })
    this.write({ method: 'initialized' })
    return result
  }
  stop() {
    this.child.stdin.end()
    this.closed('已主动断开')
    setTimeout(() => {
      if (this.child.exitCode === null) this.child.kill()
    }, 3000).unref()
  }
}
module.exports = { Rpc, locate }
