const path = require('node:path')
const fs = require('node:fs')

const { spawn } = require('node:child_process')
const { randomUUID } = require('node:crypto')
const { createInterface } = require('node:readline')

const marker = (root) => path.join(root, 'studio-mcp.endpoint')
function listen(root, handler, status) {
  const name = 'deskfolk-' + randomUUID()
  // Restrict the .NET pipe to this logon (or user on hosts without a logon SID).
  // Network access is denied independently.
  const script = fs.readFileSync(path.join(__dirname, 'pipe.ps1'), 'utf8')
  const child = spawn(
    path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
    ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script],
    {
      windowsHide: true,
      env: {
        SystemRoot: process.env.SystemRoot,
        STUDIO_PIPE: name,
        STUDIO_PARENT: String(process.pid),
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    },
  )
  let closed = false
  const remove = () => {
    try {
      if (fs.readFileSync(marker(root), 'utf8') === name) fs.unlinkSync(marker(root))
    } catch {}
  }
  child.stderr.on('data', (d) => console.error('[Studio MCP]', d.toString().slice(0, 256)))
  child.stdin.on('error', () => {})
  child.on('error', () => {
    if (!closed) status('无法启动本机连接服务')
  })
  child.once('close', () => {
    remove()
    if (!closed) status('本机连接服务已退出，请检查 Windows PowerShell 和当前登录会话')
  })
  const lines = createInterface({ input: child.stdout })
  let ready = false
  lines.on('line', async (line) => {
    if (closed) return
    try {
      if (!ready) {
        if (line !== 'ready') throw Error('管道未就绪')
        fs.writeFileSync(marker(root), name)
        ready = true
        status('在线')
        return
      }
      const output = await handler(JSON.parse(line))
      if (!closed) child.stdin.write(JSON.stringify({ output }) + '\n')
    } catch (e) {
      if (!ready) {
        child.kill()
        return
      }
      if (!closed) child.stdin.write(JSON.stringify({ error: e.message }) + '\n')
    }
  })
  return () => {
    closed = true
    remove()
    lines.close()
    child.kill()
  }
}
module.exports = { listen }
