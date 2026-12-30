const { test } = require('node:test')
const assert = require('node:assert/strict')
const { Studio } = require('../electron/codex/studio.cjs')
const { randomUUID } = require('node:crypto')
const path = require('node:path')
const os = require('node:os')
function launch() {
  const db = new (require('node:sqlite').DatabaseSync)(':memory:')
  require('../electron/database/migrate.cjs').migrate(db)
  const sessions = require('../electron/repositories/session.cjs').sessionRepository(db)
  const s = new Studio({ sessions, candidates: [], publish() {} })
  const stop = s.stop.bind(s)
  s.stop = () => {
    stop()
    db.close()
  }
  s.state.task = s.fresh(randomUUID(), 12, 'test', false, true)
  return s
}
test('only a server role and correct parent identify a specialist; deltas, completions and usage stay separate', () => {
  const s = launch(),
    t = s.state.task,
    id = randomUUID(),
    generic = randomUUID()
  s.event('thread/started', { thread: { id, parentThreadId: randomUUID(), agentRole: 'deskfolk-web' } })
  assert.deepEqual(t.child, {})
  s.event('thread/started', { thread: { id, parentThreadId: t.id, agentRole: 'deskfolk-web' } })
  s.event('thread/started', {
    thread: { id: generic, parentThreadId: t.id, agentNickname: 'deskfolk-web', agentRole: null },
  })
  assert.equal(t.child[id].slot, 4)
  assert.equal(t.child[generic].slot, -1)
  s.event('turn/started', { threadId: id, turn: { id: 'a' } })
  for (const delta of ['前', '端'])
    s.event('item/agentMessage/delta', { threadId: id, turnId: 'a', itemId: 'b', delta })
  s.event('item/agentMessage/delta', { threadId: id, turnId: 'old', itemId: 'b', delta: '旧' })
  assert.equal(t.child[id].feed[0].text, '前端')
  s.event('item/completed', {
    threadId: id,
    turnId: 'a',
    item: { type: 'agentMessage', id: 'b', text: '前端完成' },
  })
  s.event('thread/tokenUsage/updated', { threadId: id, tokenUsage: { total: { totalTokens: 62 } } })
  s.event('turn/completed', { threadId: id, turn: { status: 'completed', id: 'a' } })
  assert.equal(t.child[id].feed.length, 1)
  assert.equal(t.child[id].feed[0].text, '前端完成')
  assert.equal(t.child[id].status, '已完成')
  assert.equal(t.child[id].tokens, 62)
  assert.deepEqual(t.feed, [])
  s.stop()
})
test('reject cross-thread input and prevent unsupported privilege changes', async () => {
  const s = launch(),
    t = s.state.task
  await assert.rejects(s.dispatch('send', { id: randomUUID(), text: 'test' }), /切换/)
  assert.throws(
    () =>
      s.verify(
        { cwd: process.cwd(), sandbox: { type: 'dangerFullAccess' } },
        { cwd: process.cwd(), sandbox: 'read-only' },
      ),
    /权限/,
  )
  let answer
  await s.respond(
    { write: (m) => (answer = m) },
    {
      id: 2,
      method: 'item/commandExecution/requestApproval',
      params: { threadId: t.id, command: 'test' },
    },
  )
  assert.equal(answer.result.decision, 'decline')
  s.stop()
})
test('external message only queues and never starts a turn', async () => {
  const s = launch(),
    t = s.state.task
  t.owned = false
  t.status = '已完成'
  const calls = []
  s.call = async (m, p) => {
    calls.push(m)
    return { queuedSubmission: { id: p.clientUserMessageId } }
  }
  await s.dispatch('send', { id: t.id, text: '后续' })
  assert.equal(t.queued, 1)
  assert.deepEqual(calls, ['thread/queue/add'])
  assert.equal(t.status, '已完成')
  s.stop()
})
test('a completed reply does not hide a failed command, live or on replay', async () => {
  const s = launch(),
    t = s.state.task
  const item = {
    type: 'commandExecution',
    id: 'cmd',
    command: 'example',
    exitCode: -1,
    aggregatedOutput: 'runtime unavailable',
  }
  const turn = { id: 'a', status: 'completed', items: [item] }
  s.event('turn/started', { threadId: t.id, turn: { id: 'a' } })
  s.event('item/completed', { threadId: t.id, turnId: 'a', item })
  s.event('turn/completed', { threadId: t.id, turn: { id: 'a', status: 'completed' } })
  assert.equal(t.status, '有工具失败')
  assert.match(t.feed[0].text, /退出码 -1.*\nruntime unavailable/)
  t.owned = false
  s.call = async (m) => ({ data: m === 'thread/turns/list' ? [turn] : [] })
  await s.history(t)
  assert.equal(t.status, '有工具失败')
  assert.equal(t.feed[0].kind, '失败')
  s.stop()
})
test('supervisor discovers a child by metadata even without thread/started and keeps streaming events', async () => {
  const s = launch(),
    t = s.state.task,
    id = randomUUID(),
    dir = process.cwd()
  s.state.dir = dir
  const thread = {
    id,
    parentThreadId: t.id,
    agentRole: 'deskfolk-mobile',
    source: { subAgent: { thread_spawn: { agent_path: '/root/mobile_build' } } },
    cwd: dir,
    updatedAt: 42,
  }
  const turn = {
    id: 'turn',
    status: 'interrupted',
    completedAt: null,
    items: [{ id: 'msg', type: 'agentMessage', text: '已读' }],
  }
  s.call = async (m) => ({
    data:
      m === 'thread/list'
        ? [thread, { ...thread, id: randomUUID(), parentThreadId: randomUUID() }]
        : [turn],
  })
  s.event('item/completed', {
    threadId: t.id,
    item: {
      id: 'a',
      type: 'subAgentActivity',
      agentThreadId: id,
      agentPath: '/root/mobile_build',
      kind: 'started',
    },
  })
  await new Promise((r) => setImmediate(r))
  assert.deepEqual(Object.keys(t.child), [id])
  assert.equal(t.child[id].slot, 6)
  assert.equal(t.child[id].feed[0].text, '已读')
  assert.equal(t.child[id].status, '未确认')
  s.event('turn/started', { threadId: id, turn: { id: 'next' } })
  s.event('item/agentMessage/delta', {
    threadId: id,
    turnId: 'next',
    itemId: 'new',
    delta: '实际进展',
  })
  await s.childHistory(t)
  assert.equal(t.child[id].feed.at(-1).text, '实际进展')
  s.stop()
})
test('reconnect restores previous selection; explicit removal keeps it empty', async () => {
  const s = launch(),
    t = s.state.task
  try {
    t.status = '已完成'
    s.save()
    assert.equal(s.sessions.load().watchId, t.id)
    s.connect = async () => s.detach()
    const opens = []
    s.watchThread = async (id) => {
      opens.push(id)
      s.state.task = t
    }
    await s.dispatch('connect')
    await s.dispatch('leave', { id: t.id })
    await s.dispatch('connect')
    assert.deepEqual(opens, [t.id])
    assert.equal(s.sessions.load().watchId, null)
  } finally {
    s.stop()
  }
})

test('interrupted follow-up preserves the previous child reply and does not claim success', async () => {
  const s = launch(),
    t = s.state.task,
    id = randomUUID()
  s.state.dir = process.cwd()
  s.call = async (method) => ({
    data:
      method === 'thread/list'
        ? [{ id, parentThreadId: t.id, cwd: process.cwd(), agentRole: 'deskfolk-mobile' }]
        : [
            {
              id: 'now',
              status: 'interrupted',
              completedAt: 100,
              items: [
                { type: 'subAgentActivity', kind: 'interrupted', agentPath: '/root/mobile_build' },
              ],
            },
            {
              id: 'past',
              status: 'completed',
              items: [{ type: 'agentMessage', id: 'm', text: '未生成安装包' }],
            },
          ],
  })
  await s.childHistory(t)
  assert.equal(t.child[id].slot, 6)
  assert.equal(t.child[id].status, '已中断')
  assert.equal(t.child[id].feed[0].kind, '历史回复')
  assert.equal(t.child[id].feed[0].text, '未生成安装包')
  s.stop()
})

test('write dispatch stops on a failed fixed sandbox probe without requesting approval', async () => {
  const s = launch(),
    calls = []
  const fs = require('node:fs')
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-probe-'))
  const markers = ['AGENTS.md']
  for (const marker of markers) {
    fs.mkdirSync(path.dirname(path.join(root, marker)), { recursive: true })
    fs.writeFileSync(path.join(root, marker), '')
  }
  s.state.dir = fs.realpathSync(root)
  s.state.task = null
  s.params = () => ({})
  s.rpc = {
    stop() {},
    request: async (m, p) => {
      calls.push(m)
      if (m === 'config/read') return { config: { windows: { sandbox: 'mxc' } } }
      if (m === 'windowsSandbox/readiness') return { status: 'ready' }
      assert.equal(p.sandboxPolicy.type, 'workspaceWrite')
      assert.equal(p.sandboxPolicy.networkAccess, false)
      assert.deepEqual(p.sandboxPolicy.writableRoots, [])
      assert.equal(p.cwd, s.state.dir)
      assert.match(p.command.at(-1), /DeleteOnClose/)
      throw Error('超时')
    },
  }
  await assert.rejects(s.dispatch('start', { slot: 12, text: 'test', writable: true }), /未派发/)
  assert.deepEqual(calls, ['config/read', 'windowsSandbox/readiness', 'command/exec'])
  assert.equal(s.state.task, null)
  s.stop()
  for (const marker of markers) fs.unlinkSync(path.join(root, marker))
  fs.rmdirSync(root)
})

test('a read-only probe stays read-only and cannot be used as proof of writes', async () => {
  const { checkSandbox } = require('../electron/codex/terminal.cjs')
  const rpc = {
    request: async (method, p) => {
      if (method === 'config/read') return { config: { windows: { sandbox: 'elevated' } } }
      assert.equal(method, 'command/exec')
      assert.equal(p.sandboxPolicy.type, 'readOnly')
      assert.equal(p.command.at(-1), 'echo DESKFOLK_READY')
      return { exitCode: 0, stdout: 'DESKFOLK_READY' }
    },
  }
  await checkSandbox(rpc, process.cwd(), false)
  await assert.rejects(checkSandbox(rpc, process.cwd(), true), /MXC/)
})
test('wrong readback or wrong root cannot pass a writable probe', async () => {
  const { checkSandbox } = require('../electron/codex/terminal.cjs')
  for (const wrongRoot of [false, true]) {
    const rpc = {
      request: async (m, p) => {
        if (m === 'config/read') return { config: { windows: { sandbox: 'mxc' } } }
        if (m === 'windowsSandbox/readiness') return { status: 'ready' }
        const id = p.command.at(-1).match(/deskfolk-studio-([a-f0-9-]+)\.tmp/)[1]
        const root = wrongRoot ? path.dirname(process.cwd()) : process.cwd()
        return {
          exitCode: 0,
          stdout: Buffer.from(root).toString('base64') + '\n' + (wrongRoot ? id : 'bad'),
        }
      },
    }
    await assert.rejects(checkSandbox(rpc, process.cwd(), true), /不一致/)
  }
})

test('public workspace resolves 12 read-only profiles without a private checkout', () => {
  const { project, roles } = require('../electron/codex/studio.cjs')
  const root = project(path.resolve(__dirname, '../examples/workspace'))
  assert.ok(root)
  assert.equal(project(path.dirname(root)), '')
  const seats = roles(root)
  assert.equal(seats.length, 12)
  assert.ok(seats.every((seat) => seat.ok && seat.readOnly))
  const s = launch()
  s.state.dir = root
  assert.equal(s.params(4, false).sandbox, 'read-only')
  assert.throws(() => s.params(4, true), /只读/)
  s.stop()
})
