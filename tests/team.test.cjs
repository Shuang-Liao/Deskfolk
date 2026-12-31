const test = require('node:test')
const assert = require('node:assert/strict')
const os = require('node:os')
const fs = require('node:fs')
const path = require('node:path')
const { setTimeout: delay } = require('node:timers/promises')
const { openDatabase } = require('../electron/database/index.cjs')
const { workspace } = require('../electron/workspace/index.cjs')

test('GitHub candidates are bound to the client, fetched only after consent, then reusable', async (t) => {
  const f = setup(t, async ({ delta, system }) => {
    assert.match(system, /fixture-skill/)
    delta('技能已分配')
  })
  const { call, act, request, poll } = await f.ready()
  const sha = '1'.repeat(40)
  const bytes = Buffer.from('---\nname: fixture-skill\ndescription: mock\n---\n仅供测试')
  let downloads = 0
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.includes('/commits/')) return Response.json({ sha })
    if (url.includes('/git/trees/'))
      return Response.json({
        tree: [
          {
            type: 'blob',
            path: 'example/SKILL.md',
            size: bytes.length,
            mode: '100644',
          },
        ],
      })
    if (url.endsWith('/repos/fixture/skills'))
      return Response.json({
        full_name: 'fixture/skills',
        stargazers_count: 1000,
      })
    assert.equal(
      url,
      'https://raw.githubusercontent.com/fixture/skills/' + sha + '/example/SKILL.md',
    )
    downloads++
    return new Response(bytes)
  })
  const { choices } = await call('search_resources', {
    kind: 'skill',
    repo: 'fixture/skills',
  })
  const installs = [
    {
      candidate: choices[0].candidate,
      members: ['a'],
      purpose: '测试技能导入',
    },
  ]
  const other = await f.ui('teamPair', { name: 'other' })
  assert.throws(() => f.external(other.token, 'submit_task', { ...request, installs }), /过期/)
  const task = call('submit_task', { ...request, installs })
  assert.equal(downloads, 0)
  await act(task, 'approve')
  const done = await poll(task.taskId, 'delivered')
  await act(done, 'close')
  assert.ok(call('catalog').skills.some((s) => s.name === 'fixture-skill'))
  const repeat = call('submit_task', {
    ...request,
    requestId: 'again',
    installs,
  })
  await act(repeat, 'approve')
  const second = await poll(repeat.taskId, 'delivered')
  assert.equal(downloads, 1)
  const [managed] = (await f.ui('teamDashboard')).resources
  await assert.rejects(f.ui('teamUninstall', { source: managed.source }), /解除/)
  await act(second, 'close')
  await f.ui('teamUninstall', { source: managed.source })
  assert.ok(!call('catalog').skills.some((x) => x.name === 'fixture-skill'))
})
test('registry links for a GitHub subdirectory must still match the exact upstream repository', async (t) => {
  const f = setup(t)
  const { call } = await f.ready()
  const repo = 'modelcontextprotocol/servers'
  const request = {
    kind: 'pypi',
    repo,
    packageName: 'mcp-server-time',
    bin: 'mcp-server-time',
  }
  let link = 'https://github.com/modelcontextprotocol/servers/tree/main/src/time'
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.endsWith('/repos/' + repo))
      return Response.json({ full_name: repo, stargazers_count: 100 })
    assert.equal(url, 'https://pypi.org/pypi/mcp-server-time/json')
    return Response.json({
      info: { project_urls: { Repository: link }, version: '2026.12.25' },
    })
  })
  const result = await call('search_resources', request)
  assert.equal(result.choices[0].version, '2026.12.25')
  for (const wrong of [
    'servers-impostor/tree/main/src/time',
    'servers/tree/../other',
    'servers/issues/1',
  ]) {
    link = 'https://github.com/modelcontextprotocol/' + wrong
    await assert.rejects(call('search_resources', request), /关联不匹配/)
  }
})
function setup(t, provider = async ({ delta }) => delta('已交付')) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-team-'))
  const folder = path.join(root, 'project')
  fs.mkdirSync(folder)
  let db, w
  function start() {
    db = openDatabase(root)
    w = workspace({
      root,
      db: db.db,
      storage: {},
      publish: () => {},
      confirm: async () => false,
      provider,
    })
  }
  start()
  t.after(() => {
    w.close()
    db.close()
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 })
  })
  const ui = (...args) => w.dispatch(...args)
  const external = (token, name, args = {}) => w.callTeam({ token, name: 'studio_' + name, args })
  async function ready() {
    const pair = await ui('teamPair', { name: 'Codex' })
    const id = await ui('saveConnection', {
      kind: 'chat',
      name: 'demo',
      url: 'https://example.org/v1',
      models: ['test'],
    })
    await ui('teamModel', { modelRef: id + ':test' })
    const call = (name, args) => external(pair.token, name, args)
    const request = {
      requestId: 'r1',
      goal: '写文档',
      members: [{ key: 'a', role: '文档' }],
      assignments: [{ key: 'j1', member: 'a', instruction: '交付文档' }],
    }
    const poll = async (taskId, state) => {
      for (let i = 0; i < 150; i++) {
        const task = call('get_task', { taskId })
        if (task.state === state) return task
        await delay(10)
      }
      assert.fail(JSON.stringify(call('get_task', { taskId })))
    }
    const act = (task, action, params = {}) =>
      ui('teamDecision', {
        id: task.taskId,
        revision: task.revision,
        action,
        ...params,
      })
    return { pair, request, call, poll, act }
  }
  return {
    ui,
    folder,
    ready,
    external,
    db: () => db.db,
    restart: () => {
      w.close()
      db.close()
      start()
    },
  }
}
test('roster removal protects pending and active teams and keeps past results readable', async (t) => {
  const f = setup(t)
  const { call, act, poll, request } = await f.ready()
  const id = await f.ui('saveStaff', {
    name: '员工',
    role: '文档',
    prompt: '编写',
    style: 0,
    skills: [],
    grants: [],
  })
  const task = call('submit_task', {
    ...request,
    members: [{ ...request.members[0], employeeId: id }],
  })
  const remove = () => f.ui('remove', { type: 'staff', id })
  await assert.rejects(remove(), /团队任务/)
  await act(task, 'approve')
  const ready = await poll(task.taskId, 'delivered')
  await assert.rejects(remove(), /团队任务/)
  await act(ready, 'close')
  await remove()
  f.restart()
  assert.deepEqual(call('catalog').employees, [])
  assert.equal((await f.ui('teamDetails', { id: task.taskId })).jobs[0].result, '已交付')
  assert.equal(call('get_results', { taskId: task.taskId }).items[0].result, '已交付')
  assert.deepEqual(f.db().prepare('PRAGMA foreign_key_check').all(), [])
})
test('review keeps retry history without double counting or restoring execution grants', async (t) => {
  let first = true
  const f = setup(t, async ({ delta, timeoutMs }) => {
    assert.equal(timeoutMs, 1200000)
    if (first) {
      first = false
      throw Error('timeout')
    }
    delta('done')
  })
  const { call, act, request, poll } = await f.ready()
  const task = call('submit_task', request)
  const { taskId } = task
  await act(task, 'approve')
  const failed = await poll(taskId, 'blocked')
  call('assign', {
    taskId,
    revision: failed.revision,
    requestId: 'retry',
    assignments: [{ key: 'j2', member: 'a', instruction: 'retry' }],
  })
  const { revision } = await poll(taskId, 'blocked')
  f.restart()
  const review = {
    taskId,
    revision,
    requestId: 'summary',
    summary: '补交成功',
  }
  assert.throws(
    () =>
      call('request_review', {
        ...review,
        replacements: [{ previous: 'j2', replacement: 'j1' }],
      }),
    /替代分工/,
  )
  const saved = call('request_review', {
    ...review,
    replacements: [{ previous: 'j1', replacement: 'j2' }],
  })
  f.restart()
  const [progress] = (await f.ui('snapshot')).teamTasks
  assert.deepEqual(
    [progress.state, progress.done, progress.total, progress.people[0].total],
    ['review', 1, 1, 1],
  )
  assert.equal((await f.ui('teamDetails', { id: taskId })).jobs.length, 2)
  await act(saved, 'rework', { feedback: '补充' })
  assert.equal(call('get_task', { taskId }).state, 'interrupted')
})
test('approval, delivery, scoped access, retry, review, rework, promotion and close', async (t) => {
  let runs = 0
  const f = setup(t, async ({ delta, messages }) => {
    runs++
    delta('交付 ' + messages.length)
  })
  const { pair, request, call, poll, act } = await f.ready()
  const a = call('submit_task', request)
  assert.equal(a.state, 'pending_approval')
  assert.deepEqual(call('submit_task', request), a)
  assert.throws(() => call('submit_task', { ...request, goal: '不同目标' }), /requestId/)
  const other = await f.ui('teamPair', { name: 'dsh' })
  const taskId = a.taskId
  assert.throws(() => f.external(other.token, 'get_task', { taskId }), /无权/)
  assert.equal(runs, 0)
  await act(a, 'approve')
  const ready = await poll(taskId, 'delivered')
  assert.equal(runs, 1)
  const people = await f.ui('snapshot')
  assert.equal(people.teamTasks[0].done, 1)
  assert.equal(people.teamTasks[0].people[0].employee, people.staff[0].id)
  assert.equal(people.teamTasks[0].people[0].state, 'done')
  assert.equal(people.staff.length, 1)
  assert.equal(people.threads.length, 0)
  const thread = f.db().prepare('SELECT thread FROM task_members').get().thread
  await assert.rejects(f.ui('send', { id: thread, text: 'x' }), /团队任务/)
  const review = call('request_review', {
    taskId,
    requestId: 'r2',
    revision: ready.revision,
    summary: '请验收',
  })
  assert.throws(
    () =>
      call('assign', {
        taskId,
        revision: review.revision,
        requestId: 'r3',
        assignments: request.assignments,
      }),
    /等待用户/,
  )
  await act(review, 'rework', { feedback: '补上细节' })
  const updated = call('get_task', { taskId })
  assert.equal(updated.events[0].detail, '补上细节')
  call('assign', {
    taskId,
    revision: updated.revision,
    requestId: 'r3',
    assignments: [{ member: 'a', key: 'j2', instruction: '补写' }],
  })
  const final = await poll(taskId, 'delivered')
  assert.equal(runs, 2)
  assert.equal(call('get_results', { taskId }).items.length, 2)
  await act(final, 'promote', { member: 'a' })
  await act(final, 'close')
  assert.deepEqual((await f.ui('snapshot')).teamTasks, [])
  assert.equal((await f.ui('snapshot')).staff.length, 1)
  f.restart()
  assert.equal(call('list_tasks').tasks[0].state, 'closed')
  await f.ui('teamRevoke', { id: pair.id })
  assert.throws(() => call('catalog'), /撤销/)
})
test('desks follow the right employee through an upstream handoff, review and dismissal', async (t) => {
  const release = [Promise.withResolvers(), Promise.withResolvers()]
  const started = [Promise.withResolvers(), Promise.withResolvers()]
  let step = 0
  const f = setup(t, async ({ delta, progress }) => {
    const index = step++
    progress('正在检查格式')
    started[index].resolve()
    await release[index].promise
    delta('交付 ' + index)
  })
  const { call, poll, act, request } = await f.ready()
  const task = call('submit_task', {
    ...request,
    members: [
      { key: 'pm', role: '产品经理' },
      { key: 'qa', role: '测试工程师' },
    ],
    assignments: [
      { key: 'spec', member: 'pm', instruction: '写产品方案' },
      {
        key: 'test',
        member: 'qa',
        instruction: '验证需求',
        dependsOn: ['spec'],
      },
    ],
  })
  const snapshot = async () => (await f.ui('snapshot')).teamTasks[0]
  assert.equal((await snapshot()).people[0].employee, null)
  await act(task, 'approve')
  await started[0].promise
  const first = await snapshot()
  assert.equal(first.total, 2)
  assert.equal(first.people[0].activity, '正在检查格式')
  assert.equal(first.people[1].state, 'waiting')
  assert.deepEqual(first.people[1].upstream, [first.people[0].employee])
  assert.deepEqual(first.people[1].waitingFor, ['产品经理'])
  release[0].resolve()
  await started[1].promise
  const second = await snapshot()
  assert.equal(second.done, 1)
  assert.deepEqual(
    second.people.map((p) => p.state),
    ['done', 'running'],
  )
  assert.equal(second.people[1].job, 'test')
  assert.equal(second.people[0].activity, '')
  release[1].resolve()
  const done = await poll(task.taskId, 'delivered')
  const review = call('request_review', {
    taskId: task.taskId,
    revision: done.revision,
    requestId: 'review',
    summary: '两名员工都完成了工作',
  })
  assert.equal((await snapshot()).done, 2)
  assert.equal((await snapshot()).state, 'review')
  await act(review, 'close')
  assert.equal(await snapshot(), undefined)
  assert.equal((await f.ui('snapshot')).staff.length, 0)
})
test('shared folder, dependencies, concurrent stale writes, no persistent grant', async (t) => {
  const first = Promise.withResolvers(),
    last = Promise.withResolvers()
  const f = setup(t, async ({ invoke, messages, delta }) => {
    const text = JSON.stringify(messages)
    const file = 'doc.txt'
    if (text.includes('上游结果')) {
      assert.match(text, /成员完成/)
    } else {
      const old = await invoke('project_read', { file }, 'read')
      if (text.includes('append-A')) {
        await first.promise
        await invoke('project_write', { file, content: old + 'A' }, 'a')
        last.resolve()
      } else {
        first.resolve()
        await last.promise
        await assert.rejects(
          invoke('project_write', { file, content: old + 'B' }, 'b'),
          /FILE_CONFLICT/,
        )
        const latest = await invoke('project_read', { file }, 'latest')
        await invoke('project_write', { file, content: latest + 'B' }, 'c')
      }
    }
    delta('成员完成')
  })
  const { call, poll, act, request } = await f.ready()
  const file = path.join(f.folder, 'doc.txt')
  fs.writeFileSync(file, 'start')
  const a = call('submit_task', {
    ...request,
    workspace: f.folder,
    members: [
      { key: 'a', role: '前端' },
      { key: 'b', role: '测试' },
    ],
    assignments: [
      { key: 'a1', member: 'a', instruction: 'append-A' },
      { key: 'b1', member: 'b', instruction: 'append-B' },
      {
        key: 'done',
        member: 'b',
        instruction: 'report',
        dependsOn: ['a1', 'b1'],
      },
    ],
  })
  await act(a, 'approve')
  const done = await poll(a.taskId, 'delivered')
  assert.equal(fs.readFileSync(file, 'utf8'), 'startAB')
  const details = await f.ui('teamDetails', { id: a.taskId })
  const [early, latest] = details.jobs.flatMap((j) => j.files)
  assert.equal((await f.ui('teamOutput', { id: a.taskId, output: latest.id })).text, 'startAB')
  await assert.rejects(async () => f.ui('teamOutput', { id: a.taskId, output: early.id }), /已修改/)
  await assert.rejects(async () => f.ui('teamOutput', { id: a.taskId, output: -1 }), /找不到/)
  assert.equal((await f.ui('snapshot')).projects.length, 0)
  await act(done, 'close')
  assert.equal((await f.ui('snapshot')).staff.length, 0)
  assert.equal(call('get_results', { taskId: a.taskId }).items[1].files[0].file, 'doc.txt')
})
test('reject cycles, block unauthorized work, restore without replay', async (t) => {
  const f = setup(t)
  const { request, call, act, poll } = await f.ready()
  assert.throws(
    () =>
      call('submit_task', {
        ...request,
        assignments: [{ ...request.assignments[0], dependsOn: ['j1'] }],
      }),
    /循环/,
  )
  const a = call('submit_task', request)
  await act(a, 'approve')
  await poll(a.taskId, 'delivered')
  f.restart()
  const b = call('get_task', { taskId: a.taskId })
  assert.equal(b.state, 'interrupted')
  await act(b, 'approve')
  const done = await poll(a.taskId, 'delivered')
  assert.equal(done.jobs.length, 1)
  await act(done, 'close')
  assert.equal((await f.ui('snapshot')).staff.length, 0)
})
