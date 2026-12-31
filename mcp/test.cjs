const { test } = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const { formats } = require('./config.cjs')
const { protocol } = require('./protocol.cjs')

test('standalone discovery needs neither a token nor the desktop process', () => {
  const child = spawnSync(process.execPath, [require.resolve('./server.cjs')], {
    input:
      [
        ['initialize', { protocolVersion: '2025-06-18' }],
        ['notifications/initialized', {}],
        ['tools/list', {}],
        ['tools/call', { name: 'studio_catalog', arguments: {} }],
      ]
        .map(([method, params], id) =>
          JSON.stringify({ jsonrpc: '2.0', id: id === 1 ? undefined : id, method, params }),
        )
        .join('\n') + '\n',
    encoding: 'utf8',
    env: { ...process.env, STUDIO_MCP_TOKEN: '' },
    windowsHide: true,
    timeout: 5000,
  })
  assert.equal(child.status, 0, child.stderr)
  const replies = child.stdout
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
  assert.equal(replies.length, 3)
  const tools = replies.find((r) => r.id === 2).result.tools
  assert.equal(new Set(tools.map((t) => t.name)).size, 9)
  assert.equal(replies.find((r) => r.id === 3).result.isError, true)
})
test('configuration examples match generated JSON, TOML and YAML', () => {
  const fs = require('node:fs')
  const read = (name) =>
    fs
      .readFileSync(require.resolve('./' + name), 'utf8')
      .replaceAll('\r', '')
      .trim()
  const sample = JSON.parse(read('mcp.example.json')).mcpServers.studio
  const config = formats(sample)
  assert.equal(config.codex, read('codex.example.toml'))
  assert.equal(config.dsh, read('dsh.example.yml'))
  assert.deepEqual(JSON.parse(config.json).mcpServers.studio, sample)
})
test('tools are validated before forwarding', async () => {
  const seen = []
  const rpc = protocol(async (name, args) => {
    seen.push(name)
    return args
  })
  await rpc({ jsonrpc: '2.0', id: 0, method: 'initialize' })
  const invoke = (name, args) =>
    rpc({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } })
  assert.equal((await invoke('studio_catalog', { private: true })).error.code, -32602)
  assert.equal(
    (await invoke('studio_get_task', { taskId: 'task-1' })).result.structuredContent.taskId,
    'task-1',
  )
  assert.deepEqual(seen, ['studio_get_task'])
})
