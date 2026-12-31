#!/usr/bin/env node
// Independent MCP stdio entry, also runnable under Electron's Node runtime.
const path = require('node:path')
const fs = require('node:fs')
const { randomUUID } = require('node:crypto')
const { setTimeout: delay } = require('node:timers/promises')
const { spawn, execFile } = require('node:child_process')
const { createInterface } = require('node:readline')
const { protocol } = require('./protocol.cjs')
const { client } = require('./client.cjs')
const [profile, application, ...params] = process.argv.slice(2)
const root =
  profile ||
  process.env.STUDIO_USER_DATA ||
  path.join(process.env.APPDATA || require('node:os').homedir(), 'Deskfolk')
const exe = application || process.env.STUDIO_EXE
// On Windows, a stdio client may own the whole child process tree. Ask the
// desktop shell to open Studio as an independent GUI application instead.
async function openDesktop(executable, args) {
  if (path.extname(executable).toLowerCase() !== '.exe' || !fs.existsSync(executable))
    throw Error('未找到 Studio，请检查客户端配置中的启动路径')
  const link = path.join(root, 'studio-' + randomUUID() + '.lnk')
  const endpoint = () => {
    try {
      return fs.readFileSync(path.join(root, 'studio-mcp.endpoint'), 'utf8')
    } catch {
      return ''
    }
  }
  const previous = endpoint()
  const script = [
    "$ErrorActionPreference = 'Stop'",
    '$link = (New-Object -ComObject WScript.Shell).CreateShortcut($env:STUDIO_LINK)',
    '$link.TargetPath = $env:STUDIO_APP',
    '$link.Arguments = $env:STUDIO_ARGS',
    '$link.WorkingDirectory = $env:STUDIO_DIR',
    '$link.Save()',
    '& (Join-Path $env:SystemRoot "explorer.exe") $env:STUDIO_LINK',
  ].join('\n')
  const quote = (arg) => '"' + arg.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\+)$/, '$1$1') + '"'
  try {
    await require('node:util').promisify(execFile)(
      path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script],
      {
        windowsHide: true,
        timeout: 10000,
        env: {
          SystemRoot: process.env.SystemRoot,
          STUDIO_APP: executable,
          STUDIO_DIR: path.dirname(executable),
          STUDIO_LINK: link,
          STUDIO_ARGS: args.map(quote).join(' '),
        },
      },
    )
    // Explorer consumes the temporary shortcut asynchronously. No credentials
    // go into it. Keep it only until the new Studio process publishes its pipe.
    for (let i = 0; i < 60; i++) {
      const current = endpoint()
      if (current && current !== previous) break
      await delay(150)
    }
  } catch {
    throw Error('无法启动 Studio，请手动打开并重试')
  } finally {
    try {
      fs.unlinkSync(link)
    } catch {}
  }
}
async function launch() {
  if (!exe || !path.isAbsolute(exe))
    throw Error('请先打开 Studio，或使用「团队任务 → 外部接入与默认模型」生成的启动配置')
  const args = [...params, '--studio-mcp-background']
  if (process.platform === 'win32') return openDesktop(exe, args)
  return new Promise((resolve, reject) => {
    const env = { ...process.env }
    delete env.ELECTRON_RUN_AS_NODE
    delete env.STUDIO_MCP_TOKEN
    const child = spawn(exe, args, {
      env,
      detached: true,
      windowsHide: true,
      stdio: 'ignore',
    })
    child.once('error', reject)
    child.once('spawn', () => {
      child.unref()
      resolve()
    })
  })
}
const respond = protocol(client({ root, launch, token: process.env.STUDIO_MCP_TOKEN }))
const lines = createInterface({ input: process.stdin, crlfDelay: Infinity })
lines.on('line', async (line) => {
  let out
  try {
    if (Buffer.byteLength(line) > 1048576) throw Error()
    out = await respond(JSON.parse(line))
  } catch {
    out = {
      jsonrpc: '2.0',
      id: null,
      error: { code: -32700, message: 'Invalid JSON or message too large' },
    }
  }
  if (out) process.stdout.write(JSON.stringify(out) + '\n')
})
