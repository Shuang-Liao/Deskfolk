const path = require('node:path')
const { randomUUID } = require('node:crypto')

// The renderer never supplies a path, script or executable. The only variable is a UUID.
// CreateNew prevents overwrites. DeleteOnClose also removes the probe on process exit.
function writeProbe(id) {
  return [
    "$ErrorActionPreference='Stop'",
    '$root = [Environment]::CurrentDirectory',
    "$file = [IO.Path]::Combine($root, '.phm-studio-" + id + ".tmp')",
    "$bytes = [Text.Encoding]::ASCII.GetBytes('" + id + "')",
    '$stream = [IO.FileStream]::new($file, [IO.FileMode]::CreateNew, [IO.FileAccess]::ReadWrite, [IO.FileShare]::None, 4096, [IO.FileOptions]::DeleteOnClose)',
    "try { $stream.Write($bytes,0,$bytes.Length); $stream.Flush($true); $stream.Position=0; $copy=[byte[]]::new($bytes.Length); if ($stream.Read($copy,0,$copy.Length) -ne $bytes.Length) { throw 'Short read' } } finally { $stream.Dispose() }",
    "if ([IO.File]::Exists($file)) { throw 'Temporary file still exists' }",
    '[Console]::WriteLine([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($root)))',
    '[Console]::WriteLine([Text.Encoding]::ASCII.GetString($copy))',
  ].join('; ')
}

async function checkSandbox(rpc, cwd, write) {
  if (!cwd || !path.isAbsolute(cwd) || !rpc || rpc.dead) throw Error('请先连接 Codex 并选择 PHM 工程')
  const system = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32')
  const id = randomUUID()
  const started = Date.now()
  if (write) {
    const { config } = await rpc.request('config/read', { cwd, excludeOrigins: true })
    if (config?.windows?.sandbox !== 'mxc')
      throw Error('当前会话未选用 MXC，已停止项目写入。请检查本机 Codex 和 Windows 沙箱设置。')
    const ready = await rpc.request('windowsSandbox/readiness', {})
    if (ready.status !== 'ready') throw Error('Windows 沙箱未就绪，请检查系统支持和本机管理策略。')
  }
  const command = write
    ? [
        path.join(system, 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
        '-NoLogo',
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        writeProbe(id),
      ]
    : [path.join(system, 'cmd.exe'), '/d', '/c', 'echo PHM_STUDIO_READY']
  const sandboxPolicy = write
    ? {
        type: 'workspaceWrite',
        writableRoots: [],
        networkAccess: false,
        excludeTmpdirEnvVar: true,
        excludeSlashTmp: true,
      }
    : { type: 'readOnly', networkAccess: false }
  const result = await rpc.request(
    'command/exec',
    { cwd, command, sandboxPolicy, timeoutMs: 15000 },
    30000,
  )
  if (result.exitCode !== 0)
    throw Error(
      '退出码 ' +
        result.exitCode +
        ' ' +
        String(result.stderr || '')
          .trim()
          .slice(0, 160),
    )
  const lines = result.stdout.trim().split(/\r?\n/)
  if (write) {
    if (lines.length !== 2 || lines[1] !== id) throw Error('写入后读回的内容不一致')
    const actual = Buffer.from(lines[0], 'base64').toString('utf8')
    if (!path.isAbsolute(actual) || path.relative(cwd, actual) !== '')
      throw Error('终端实际工作目录与所选项目不一致')
  } else if (result.stdout.trim() !== 'PHM_STUDIO_READY') throw Error('只读命令没有返回预期内容')
  return Date.now() - started
}
module.exports = { checkSandbox }
