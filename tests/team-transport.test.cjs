const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { once } = require('node:events')
const { listen } = require('../electron/team/transport.cjs')
const { client } = require('../mcp/client.cjs')

test('stdio discovery and invalid calls never start Studio', async () => {
  const proc = spawn(process.execPath, [path.resolve('mcp/server.cjs')], { windowsHide: true })
  let output = ''
  proc.stdout.on('data', (d) => (output += d))
  const done = once(proc, 'close')
  const requests = [
    ['initialize', { protocolVersion: '2025-06-18' }],
    ['tools/list'],
    ['tools/call', { name: 'studio_submit_task', arguments: {} }],
    ['tools/call', { name: 'unknown' }],
  ]
  proc.stdin.end(
    requests
      .map(([method, params], id) => JSON.stringify({ jsonrpc: '2.0', id, method, params }))
      .join('\n') + '\n',
  )
  assert.equal((await done)[0], 0)
  const responses = output
    .trim()
    .split('\n')
    .map((x) => JSON.parse(x))
    .sort((a, b) => a.id - b.id)
  assert.equal(responses[0].result.protocolVersion, '2025-06-18')
  assert.ok(responses[1].result.tools.find((t) => t.name === 'studio_catalog'))
  assert.equal(responses[2].error.code, -32602)
  assert.equal(responses[3].error.code, -32602)
})
test(
  'first tool call starts a missing host and subsequent calls reuse the Windows pipe',
  { skip: process.platform !== 'win32', timeout: 25000 },
  async (t) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-start-'))
    let close
    let starts = 0
    t.after(() => {
      close?.()
      fs.rmSync(root, { recursive: true, force: true })
    })
    const launch = async () => {
      starts++
      const ready = Promise.withResolvers()
      close = listen(
        root,
        ({ name }) => ({ name }),
        (status) => (status === '在线' ? ready.resolve() : ready.reject(Error(status))),
      )
      await ready.promise
    }
    const call = client({ root, token: 'paired', launch })
    assert.equal(starts, 0)
    assert.deepEqual(await call('studio_catalog', {}), { name: 'studio_catalog' })
    assert.deepEqual(await call('studio_list_tasks', {}), { name: 'studio_list_tasks' })
    assert.equal(starts, 1)
  },
)
test(
  'Windows pipe handles reconnect, errors and unicode',
  { skip: process.platform !== 'win32', timeout: 25000 },
  async (t) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-pipe-'))
    const ready = Promise.withResolvers()
    const close = listen(
      root,
      ({ token, args }) => {
        if (token !== 'paired') throw Error('未配对')
        return args
      },
      (status) => (status === '在线' ? ready.resolve() : ready.reject(Error(status))),
    )
    t.after(() => {
      close()
      fs.rmSync(root, { recursive: true, force: true })
    })
    await ready.promise
    const invoke = (token) =>
      client({ root, token, launch: async () => assert.fail('unexpected launch') })
    const call = invoke('paired')
    await assert.rejects(invoke('other')('test', {}), /未配对/)
    const args = { text: '中文回复\n'.repeat(10000) }
    assert.deepEqual(await call('test', args), args)
    assert.deepEqual(await call('test', { ok: true }), { ok: true })
  },
)
