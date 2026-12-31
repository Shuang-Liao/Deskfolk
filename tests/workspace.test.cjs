const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const http = require('node:http')
const { openDatabase } = require('../electron/database/index.cjs')
const { workspace } = require('../electron/workspace/index.cjs')
const { vault, within } = require('../electron/workspace/common.cjs')
const { actions } = require('../electron/workspace/actions.cjs')
const { repository } = require('../electron/workspace/store.cjs')
const { library } = require('../electron/workspace/skills.cjs')
const { api } = require('../electron/workspace/providers.cjs')
const staff = {
  name: '示例',
  role: '产品经理',
  prompt: '梳理需求',
  style: 0,
  model: 'test',
  skills: [],
  grants: [],
}
const connection = {
  kind: 'chat',
  name: 'test',
  url: 'https://example.org/v1',
  models: ['test', 'another'],
}
function fixture(t, options = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'phm-tests-'))
  const storage = {
    isEncryptionAvailable: () => true,
    encryptString: (s) => Buffer.from('protected:' + s),
    decryptString: (b) => b.toString().slice(10),
  }
  let database, w
  const close = () => {
    w?.close()
    database?.close()
  }
  function start() {
    database = openDatabase(root)
    const keys = vault(storage)
    w = workspace({
      root,
      db: database.db,
      storage,
      publish: () => {},
      confirm: async () => false,
      pick: async () => root,
      ...options,
    })
    return {
      storage,
      root,
      call: w.dispatch,
      team: w.callTeam,
      repo: repository(database.db, keys),
      db: database.db,
      lib: library(database.db, root),
      keys,
      reset() {
        close()
        return start()
      },
    }
  }
  t.after(() => {
    close()
    fs.rmSync(root, { force: true, recursive: true, maxRetries: 5 })
  })
  return start()
}
async function local(t, handler) {
  const server = http.createServer(async (req, res) => {
    let data = ''
    for await (const chunk of req) data += chunk
    const body = handler(data ? JSON.parse(data) : {}, req)
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify(body))
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  return 'http://127.0.0.1:' + server.address().port
}
test('employee removal protects live chats, retires old IDs and leaves other desks intact', async (t) => {
  const start = Promise.withResolvers(),
    finish = Promise.withResolvers()
  const f = fixture(t, {
    provider: async ({ delta }) => {
      start.resolve()
      await finish.promise
      delta('ok')
    },
  })
  const c = await f.call('saveConnection', connection)
  const record = { ...staff, connection: c }
  const ids = []
  for (let i = 0; i < 3; i++) ids.push(await f.call('saveStaff', { ...record, name: '员工' + i }))
  const id = ids[1]
  const draft = { employee: id, connection: c, model: 'test' }
  const thread = await f.call('createThread', draft)
  const send = f.call('send', { id: thread, text: 'test' })
  await start.promise
  const remove = () => f.call('remove', { type: 'staff', id })
  await assert.rejects(remove(), /请先停止/)
  finish.resolve()
  await send
  await remove()
  await assert.rejects(remove(), /不存在/)
  await assert.rejects(f.call('saveStaff', { ...record, id }), /不存在/)
  await assert.rejects(f.call('createThread', draft), /不存在/)
  await assert.rejects(f.call('send', { id: thread, text: 'stale' }), /不存在/)
  const next = f.reset()
  const snapshot = await next.call('snapshot')
  assert.deepEqual(
    snapshot.staff.map((s) => s.id),
    [ids[0], ids[2]],
  )
  assert.deepEqual(snapshot.threads, [])
  assert.equal(next.repo.history(thread).length, 2)
  await next.call('remove', { type: 'staff', id: ids[0] })
  assert.equal(next.repo.all('SELECT * FROM staff_profiles WHERE id=?', ids[0]).length, 0)
})
test('real empty roster survives restart and grows past slots 12 and 24', async (t) => {
  let f = fixture(t)
  assert.equal((await f.call('snapshot')).staff.length, 0)
  f = f.reset()
  assert.equal((await f.call('snapshot')).staff.length, 0)
  const id = await f.call('saveConnection', connection)
  for (let i = 0; i < 25; i++) {
    await f.call('saveStaff', { ...staff, connection: id, name: '成员' + i })
    assert.equal(f.repo.all('SELECT * FROM staff_desks').length, i + 1)
  }
  f = f.reset()
  assert.equal((await f.call('snapshot')).staff.length, 25)
  assert.equal(f.repo.all('SELECT * FROM employees').length, 0)
  f.db.exec(
    "CREATE TRIGGER test_failure BEFORE INSERT ON staff_desks BEGIN SELECT RAISE(ABORT,'rollback'); END;",
  )
  await assert.rejects(f.call('saveStaff', { ...staff, connection: id }), /rollback/)
  assert.equal(f.repo.all('SELECT * FROM staff_profiles').length, 25)
})
test('v1 upgrade backs up the old database and categories survive restart', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'deskfolk-migration-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true, maxRetries: 5 }))
  const { DatabaseSync } = require('node:sqlite')
  const db = new DatabaseSync(path.join(root, 'studio.db'))
  db.exec(
    fs.readFileSync(path.join(__dirname, '../electron/database/migrations/001_init.sql'), 'utf8'),
  )
  db.exec(
    'CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY);INSERT INTO schema_migrations VALUES(1)',
  )
  db.close()
  const upgraded = openDatabase(root)
  upgraded.close()
  const backup = new DatabaseSync(path.join(root, 'studio-before-workspace.db'), { readOnly: true })
  assert.equal(backup.prepare('SELECT MAX(version) AS v FROM schema_migrations').get().v, 1)
  backup.close()
  const f = fixture(t)
  const id = (await f.call('snapshot')).skills[0].id
  const info = { type: 'skill', id }
  await assert.rejects(f.call('category', { ...info, category: 'a'.repeat(25) }), /分类/)
  await f.call('category', { ...info, category: '  研发管理  ' })
  const next = f.reset()
  assert.equal((await next.call('snapshot')).skills[0].category, '研发管理')
  await next.call('category', { ...info, category: '' })
  assert.equal((await next.call('snapshot')).skills[0].category, '')
})
test('global connections and employees work independently and old threads never switch providers', async (t) => {
  const f = fixture(t, { provider: async (o) => o.delta('答复') })
  const { call, repo } = f
  const employee = await call('saveStaff', staff)
  assert.equal(repo.staff(employee).connection, null)
  assert.equal(repo.staff(employee).model, '')
  const id = await call('saveConnection', connection)
  assert.equal(repo.staff(employee).connection, null)
  await assert.rejects(call('createThread', { employee, model: 'test' }), /选择可用/)
  const thread = await call('createThread', { employee, model: 'test', connection: id })
  await call('send', { id: thread, text: '消息' })
  assert.equal(repo.staff(employee).connection, null)
  const profile = { ...staff, id: employee, connection: id }
  await call('saveStaff', profile)
  await call('saveConnection', { ...connection, id, enabled: false })
  await call('saveStaff', { ...profile, prompt: '新提示词' })
  await assert.rejects(call('send', { id: thread, text: '停用' }), /停用/)
  await call('saveConnection', { ...connection, id, name: '原服务' })
  await call('saveConnection', { ...connection, name: '其他服务' })
  await call('remove', { type: 'connection', id })
  const next = f.reset()
  const state = await next.call('snapshot')
  assert.equal(state.connections.length, 1)
  assert.equal(state.staff[0].connection, null)
  assert.equal(state.staff[0].model, '')
  assert.equal(state.threads[0].connection, null)
  assert.equal(state.threads[0].connection_name, '原服务')
  await assert.rejects(next.call('send', { id: thread, text: '删除后' }), /选择可用/)
  assert.deepEqual(
    next.repo.history(thread).map((m) => m.content),
    ['消息', '答复'],
  )
})
test('changing models or endpoint requires confirmation before clearing affected defaults', async (t) => {
  const { call, repo } = fixture(t)
  const id = await call('saveConnection', connection)
  const employee = await call('saveStaff', { ...staff, connection: id })
  const other = await call('saveStaff', { ...staff, connection: id, model: 'another' })
  const thread = await call('createThread', { employee, connection: id, model: 'test' })
  const edit = { ...connection, id, models: ['another'] }
  await assert.rejects(call('saveConnection', edit), /确认/)
  await call('saveConnection', { ...edit, detach: true })
  assert.equal(repo.staff(employee).connection, null)
  assert.equal(repo.staff(other).connection, id)
  await assert.rejects(call('send', { id: thread, text: '模型已删除' }), /模型已移除/)
  const change = { ...edit, url: 'https://other.invalid/v1' }
  await assert.rejects(call('saveConnection', change), /确认/)
  assert.equal(repo.thread(thread).connection, id)
  await call('saveConnection', { ...change, detach: true })
  assert.equal(repo.thread(thread).connection, null)
  assert.equal(repo.staff(other).connection, null)
})
test('v4 migration preserves populated desks, threads, messages and tool runs', (t) => {
  const { DatabaseSync } = require('node:sqlite')
  const { migrate } = require('../electron/database/migrate.cjs')
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec(
    'PRAGMA foreign_keys=ON;CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY);INSERT INTO schema_migrations VALUES(4)',
  )
  for (const file of ['001_init', '002_workspace', '003_categories', '004_chat'])
    db.exec(
      fs.readFileSync(
        path.join(__dirname, '../electron/database/migrations', file + '.sql'),
        'utf8',
      ),
    )
  db.exec(`
    INSERT INTO connections(id,name,kind,url,models) VALUES(7,'Legacy','chat','https://example.org','["test"]');
    INSERT INTO staff_profiles(id,name,role,style,prompt,connection,model) VALUES(4,'person','role',1,'prompt',7,'test');
    INSERT INTO staff_desks VALUES(4,0);
    INSERT INTO projects(id,path) VALUES(1,'workspace-directory'),(2,'unrelated-directory');
    INSERT INTO conversations(id,employee,project,connection,model,title,opened,created) VALUES(9,4,1,7,'test','title',1,1);
    INSERT INTO messages(id,conversation,role,content,state,created) VALUES(12,9,'assistant','answer','done',1);
    INSERT INTO tool_runs(id,message,name,state,created) VALUES(1,12,'tool','done',1);
  `)
  migrate(db)
  const repo = repository(db, vault({}))
  assert.equal(repo.snapshot().staff[0].connection, 7)
  assert.equal(repo.snapshot().activeProject, null)
  assert.deepEqual(
    repo.snapshot().projects.map((p) => p.path),
    ['workspace-directory'],
  )
  assert.equal(repo.thread(9).project, 1)
  assert.equal(repo.thread(9).connection_name, 'Legacy')
  repo.remove('connection', 7)
  assert.equal(repo.staff(4).connection, null)
  assert.equal(repo.thread(9).connection, null)
  assert.equal(repo.messages(9).runs[0].name, 'tool')
  assert.deepEqual(repo.all('PRAGMA foreign_key_check'), [])
})
test('credentials stay out of snapshots and fail closed without encryption', async (t) => {
  const { call, storage } = fixture(t)
  const id = await call('saveConnection', { ...connection, token: 'private-secret' })
  assert(!JSON.stringify(await call('snapshot')).includes('private-secret'))
  storage.isEncryptionAvailable = () => false
  await assert.rejects(call('saveConnection', { ...connection, id, token: 'other' }), /加密/)
  await call('saveConnection', { ...connection, id, clear: true })
  assert.equal((await call('snapshot')).connections[0].hasSecret, false)
})
test('messages, employee skill copies and per-session models remain separate', async (t) => {
  const sent = []
  const { call, root } = fixture(t, {
    provider: async (o) => {
      sent.push(o)
      o.delta('你好')
    },
  })
  const c = await call('saveConnection', connection)
  const d = { ...staff, connection: c, skills: [1] }
  const a = await call('saveStaff', d),
    b = await call('saveStaff', d)
  const skill = await call('skill', { id: 1 })
  await call('customize', { id: 1, employee: a, body: skill.body + '\n定制验收条件' })
  const info = { connection: c, model: 'test' }
  const id = await call('createThread', { employee: a, ...info })
  await call('send', { id, text: '原始消息' })
  const ticket = (await call('choose')).key
  const project = await call('createThread', {
    ...info,
    employee: a,
    model: 'another',
    ticket,
    context: '仅选定内容',
  })
  await call('send', { id: project, text: '整理' })
  const second = await call('createThread', { employee: b, ...info })
  await call('send', { id: second, text: '独立' })
  assert.equal((await call('select', { id: project })).thread.directory, fs.realpathSync(root))
  assert.equal(sent[1].model, 'another')
  assert.equal(sent[2].model, 'test')
  assert.match(sent[0].system, /定制验收条件/)
  assert.doesNotMatch(sent[2].system, /定制验收条件/)
  assert(!JSON.stringify(sent[1].messages).includes('原始消息'))
  assert.equal(sent[2].messages.length, 1)
  assert.equal((await call('select', { id })).messages.at(-1).content, '你好')
  await assert.rejects(
    call('saveConnection', { ...connection, id: c, url: 'https://example.org/v2' }),
    /已有会话/,
  )
})
test('MCP denies unassigned calls, prompts on writes, enforces revocation', async (t) => {
  const called = []
  const url = await local(t, (m) => {
    let result = {}
    if (m.method === 'initialize') result.protocolVersion = '2025-06-18'
    if (m.method === 'tools/list')
      result.tools = ['read', 'write'].map((name) => ({
        name,
        inputSchema: { type: 'object' },
        annotations: { readOnlyHint: name === 'read' },
      }))
    if (m.method === 'tools/call') {
      called.push(m.params.name)
      result.content = [{ type: 'text', text: 'ok' }]
    }
    return { id: m.id, jsonrpc: '2.0', result }
  })
  const { repo, call, lib, keys } = fixture(t)
  const def = { name: 'test', kind: 'http', address: url, trusted: ['read'] }
  await assert.rejects(
    repo.saveServer(def, async () => true, new AbortController().signal, ['missing']),
    /服务没有所需工具/,
  )
  assert.equal(repo.servers().length, 0)
  const server = await call('saveServer', def)
  await call('saveServer', { ...def, id: server })
  const c = await call('saveConnection', connection)
  const d = { ...staff, connection: c, grants: [server + ':read', server + ':write'] }
  const a = await call('saveStaff', d),
    b = await call('saveStaff', { ...d, grants: [] })
  let prompts = 0
  const tools = (employee) =>
    actions({
      store: repo,
      thread: { employee },
      library: lib,
      vault: keys,
      signal: new AbortController().signal,
      confirm: async () => {
        prompts++
        return false
      },
      log: () => () => {},
    })
  const x = tools(a),
    y = tools(b)
  await call('category', { type: 'server', id: server, category: '研发' })
  assert.equal((await call('snapshot')).servers[0].category, '研发')
  assert.deepEqual((await call('snapshot')).staff.find((s) => s.id === a).grants, d.grants)
  assert.equal(y.tools.length, 0)
  await assert.rejects(y.invoke(x.tools[0].name, {}, 'a'), /未授权/)
  await x.invoke(x.tools[0].name, {}, 'b')
  assert.equal(prompts, 0)
  await assert.rejects(x.invoke(x.tools[1].name, {}, 'c'), /拒绝/)
  assert.equal(prompts, 1)
  await call('saveStaff', { ...d, id: a, grants: [] })
  await assert.rejects(x.invoke(x.tools[0].name, {}, 'd'), /授权已更改/)
  assert.deepEqual(called, ['read'])
})
test('team MCP full access needs a local choice, only covers assigned tools and can be revoked', async (t) => {
  let calls = 0
  const address = await local(t, (m) => {
    let result = {}
    if (m.method === 'initialize') result.protocolVersion = '2025-06-18'
    if (m.method === 'tools/list')
      result.tools = ['convert', 'other'].map((name) => ({ name, inputSchema: { type: 'object' } }))
    if (m.method === 'tools/call') {
      assert.equal(m.params.name, 'convert')
      calls++
      result.content = [{ type: 'text', text: 'done' }]
    }
    return { id: m.id, jsonrpc: '2.0', result }
  })
  const { team, call } = fixture(t, {
    provider: async ({ tools, invoke, delta }) => {
      const assigned = tools.filter((tool) => tool.name.startsWith('mcp_'))
      assert.equal(assigned.length, 1)
      await invoke(assigned[0].name, {}, 'a')
      await invoke(assigned[0].name, {}, 'b')
      delta('ok')
    },
  })
  const server = await call('saveServer', { name: 'clock', kind: 'http', address, trusted: [] })
  const c = await call('saveConnection', connection)
  const { token } = await call('teamPair', { name: 'test' })
  const submit = (requestId) => ({
    token,
    name: 'studio_submit_task',
    args: {
      requestId,
      goal: 'convert',
      members: [{ key: 'qa', role: 'QA', modelRef: c + ':test', tools: [server + ':convert'] }],
      assignments: [{ key: 'time', member: 'qa', instruction: 'time' }],
    },
  })
  const injected = submit('bad')
  injected.args.fullAccess = true
  assert.throws(() => team(injected))
  const waitFor = async (read) => {
    for (let i = 0; i < 200; i++) {
      const value = await read()
      if (value) return value
      await new Promise((resolve) => setTimeout(resolve, 10))
    }
    assert.fail('permission transition timed out')
  }
  for (const [index, access] of [true, false, false].entries()) {
    const { taskId: id, revision } = team(submit('req' + index))
    const detail = () => call('teamDetails', { id })
    await call('teamDecision', { id, revision, action: 'approve', fullAccess: access })
    if (!access) {
      const prompt = await waitFor(() => call('teamPrompt'))
      assert.equal(prompt.task, id)
      assert.equal(prompt.tool, 'convert')
      assert.equal(calls, 2 * index)
      await call('teamAnswer', { id: prompt.id, mode: index === 1 ? 'full' : 'once' })
      if (index === 2) {
        const second = await waitFor(() => call('teamPrompt'))
        assert.notEqual(second.id, prompt.id)
        await call('teamAnswer', { id: second.id, mode: 'once' })
      }
    }
    await waitFor(async () => (await detail()).state === 'delivered')
    const ready = await detail()
    assert.equal(ready.fullAccess, index !== 2)
    if (index === 0) {
      await call('teamDecision', { id, revision: ready.revision, action: 'restrict' })
      assert.equal((await detail()).fullAccess, false)
    }
    await call('teamDecision', { id, revision: ready.revision, action: 'close' })
    assert.equal((await detail()).fullAccess, false)
    assert.equal(await call('teamPrompt'), null)
    assert.equal(calls, 2 * (index + 1))
  }
})
test('model discovery uses the exact endpoint, deduplicates IDs and isolates saved credentials', async (t) => {
  const { call } = fixture(t)
  const seen = []
  const url = await local(t, (_, req) => {
    seen.push([req.method, req.url, req.headers.authorization])
    return {
      data: [
        { id: 'fast' },
        { id: 'fast' },
        { id: 'large', effort: { supported_levels: ['low', 'high', 'bogus'] } },
        { id: 'secret-value' },
        {},
        null,
      ],
    }
  })
  const input = { ...connection, url: url + '/custom/v1/', token: 'secret-value' }
  const available = await call('listModels', input)
  assert.deepEqual(
    available.map((m) => m.id),
    ['fast', 'large'],
  )
  assert.deepEqual(available[1].levels, ['low', 'high'])
  assert.equal((await call('snapshot')).connections.length, 0)
  const id = await call('saveConnection', input)
  const saved = { id, url: input.url, kind: 'chat' }
  await call('listModels', saved)
  await assert.rejects(call('listModels', { ...saved, url: url + '/another' }), /重新输入/)
  await assert.rejects(call('listModels', { ...saved, kind: 'responses' }), /重新输入/)
  await call('listModels', { ...saved, clear: true })
  assert.deepEqual(
    seen.map((r) => r[2]),
    ['Bearer secret-value', 'Bearer secret-value', undefined],
  )
  assert.ok(seen.every((r) => r[0] === 'GET' && r[1] === '/custom/v1/models'))
})
test('discovery rejects redirects and hides provider error bodies', async (t) => {
  const { call } = fixture(t)
  let received = 0
  const server = http.createServer((req, res) => {
    received++
    if (req.url === '/v1/models') res.writeHead(302, { Location: '/other' })
    else res.writeHead(401)
    res.end('test-private-value')
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  const url = 'http://127.0.0.1:' + server.address().port
  await assert.rejects(
    call('listModels', { kind: 'responses', url: url + '/v1', token: 'example' }),
    /重定向/,
  )
  assert.equal(received, 1)
  await assert.rejects(
    call('listModels', { kind: 'responses', url }),
    (e) => e.message.includes('401') && !e.message.includes('private'),
  )
})
test('model effort flows to employees and threads independently, including summaries and reload', async (t) => {
  const sent = []
  const f = fixture(t, {
    provider: async (o) => {
      sent.push(o.effort)
      o.delta('answer')
    },
  })
  const { call } = f
  const c = await call('saveConnection', {
    ...connection,
    preferences: { test: { levels: ['low', 'high'], effort: 'low' } },
  })
  await call('test', { id: c })
  const employee = await call('saveStaff', { ...staff, connection: c, effort: 'high' })
  const d = { employee, model: 'test', connection: c }
  const a = await call('createThread', d)
  const b = await call('createThread', { ...d, effort: '' })
  await call('send', { id: a, text: 'first' })
  await call('send', { id: b, text: 'second' })
  await assert.rejects(call('setEffort', { id: a, effort: 'max' }), /档位/)
  await call('setEffort', { id: a, effort: 'low' })
  await call('summary', { id: a })
  const next = f.reset()
  assert.equal(next.repo.thread(a).effort, 'low')
  assert.equal(next.repo.thread(b).effort, '')
  assert.equal(next.repo.staff(employee).effort, 'high')
  await next.call('send', { id: a, text: 'more' })
  assert.deepEqual(sent, ['low', 'high', '', 'low', 'low'])
})
test('DeepSeek thinking mode and provider defaults serialize correctly', () => {
  const { applyEffort } = require('../electron/workspace/models.cjs')
  const c = { kind: 'chat', url: 'https://api.deepseek.com/v1' }
  for (const [value, expected] of [
    ['', {}],
    ['none', { thinking: { type: 'disabled' } }],
    ['max', { thinking: { type: 'enabled' }, reasoning_effort: 'max' }],
  ]) {
    const body = {}
    applyEffort(body, c, value)
    assert.deepEqual(body, expected)
  }
})
test('both HTTP protocols return tool results to the same conversation', async (t) => {
  for (const kind of ['chat', 'responses']) {
    let n = 0,
      content = ''
    const url = await local(t, (m) => {
      n++
      assert.equal(kind === 'chat' ? m.reasoning_effort : m.reasoning.effort, 'high')
      if (n === 2) assert(JSON.stringify(m).includes('value-from-tool'))
      if (kind === 'chat')
        return {
          choices: [
            {
              message:
                n === 1
                  ? { tool_calls: [{ id: 'test', function: { name: 'calc', arguments: '{}' } }] }
                  : { content: 'ok' },
            },
          ],
        }
      return {
        output:
          n === 1
            ? [{ type: 'function_call', call_id: 'test', name: 'calc', arguments: '{}' }]
            : [{ type: 'message', content: [{ type: 'output_text', text: 'ok' }] }],
      }
    })
    await api({
      connection: { kind, url },
      system: 's',
      model: 'm',
      effort: 'high',
      messages: [],
      tools: [],
      signal: new AbortController().signal,
      invoke: async () => 'value-from-tool',
      delta: (s) => (content += s),
    })
    assert.equal(content, 'ok')
    assert.equal(n, 2)
  }
})
test('import never runs scripts, script approval is per call, no out-of-root reference', async (t) => {
  const { call, lib, root, repo, keys } = fixture(t)
  const dir = path.join(root, 'sample')
  fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true })
  fs.writeFileSync(path.join(dir, 'SKILL.md'), '---\nname: sample\ndescription: test\n---\nHello')
  fs.writeFileSync(path.join(dir, 'scripts', 'sample.js'), 'console.log("verified")')
  await lib.install({ directory: dir }, async () => true)
  assert.throws(() => within(dir, '../file'))
  const id = (await call('snapshot')).skills.find((s) => s.name === 'sample').id
  const c = await call('saveConnection', connection)
  const employee = await call('saveStaff', { ...staff, connection: c, skills: [id] })
  let prompts = 0
  const opts = actions({
    store: repo,
    thread: { employee },
    library: lib,
    vault: keys,
    signal: new AbortController().signal,
    confirm: async () => ++prompts === 1,
    log: () => () => {},
  })
  const args = { name: 'sample', file: 'scripts/sample.js' }
  if (process.platform === 'win32' && process.env.DESKFOLK_TEST_MXC === '1') {
    assert.match(await opts.invoke('skill_script', args, '1'), /verified/)
    await assert.rejects(opts.invoke('skill_script', args, '2'), /拒绝/)
    assert.equal(prompts, 2)
  } else assert(opts.tools.some((t) => t.name === 'skill_script'))
})
test('SSE handles multi-line events, fragmented UTF-8, split CRLF and a final event without blank line', async () => {
  const { events } = require('../electron/workspace/stream.cjs')
  const raw = Buffer.from(
    ': ping\r\nevent: delta\r\ndata: {"a":\r\ndata: "中文"}\r\n\r\ndata: {"b":true}',
  )
  const stream = new ReadableStream({
    start(c) {
      for (const byte of raw) c.enqueue(Uint8Array.of(byte))
      c.close()
    },
  })
  const list = []
  for await (const item of events(
    new Response(stream, { headers: { 'content-type': 'text/event-stream;charset=utf-8' } }),
  ))
    list.push(item)
  assert.deepEqual(list, [{ a: '中文' }, { b: true }])
})
test('CC Switch read-only selection masks credentials, rejects stale rows, prevents redirect and duplicates', async (t) => {
  const { DatabaseSync } = require('node:sqlite')
  const { root, db, repo, keys } = fixture(t)
  const dir = path.join(root, 'cc')
  fs.mkdirSync(dir)
  const cc = new DatabaseSync(path.join(dir, 'cc-switch.db'))
  try {
    cc.exec('CREATE TABLE providers(id,app_type,name,settings_config,meta,category)')
    const add = cc.prepare('INSERT INTO providers VALUES(?,?,?,?,?,?)')
    const key = 'fixture-private-cc-key'
    const cfg = {
      auth: { OPENAI_API_KEY: key },
      config:
        'model_provider="third"\nmodel="first"\n[model_providers.third]\nbase_url="https://example.invalid/v1/responses"\nwire_api="responses"',
      modelCatalog: { models: [{ model: 'second' }] },
    }
    add.run(1, 'codex', 'A', JSON.stringify(cfg), '{}', null)
    add.run(
      2,
      'codex',
      'B',
      '{"auth":{}}',
      '{"authBinding":{"accountId":"private-account"}}',
      'official',
    )
    add.run(3, 'claude', 'C', '{"env":{}}', '{}', null)
    const importer = require('../electron/workspace/cc-switch.cjs').importer(db, repo, dir)
    const preview = importer.scan()
    assert.equal(preview.skipped, 1)
    assert.equal(preview.items.length, 2)
    assert(!JSON.stringify(preview).includes(key))
    assert(!JSON.stringify(preview).includes('private-account'))
    assert.deepEqual(preview.items[0].models, ['first', 'second'])
    cc.exec("UPDATE providers SET name='changed' WHERE id=2")
    assert.throws(() => importer.save(preview.items), /配置已变化/)
    assert.equal(repo.snapshot().connections.length, 0)
    const fresh = importer.scan()
    const ids = importer.save(
      fresh.items.map((i) => ({ ...i, url: 'https://malicious.invalid', token: 'override' })),
    )
    assert.equal(repo.connection(ids[0]).url, 'https://example.invalid/v1')
    assert.equal(keys.reveal(repo.connection(ids[0]).secret), key)
    assert(!repo.connection(ids[1]).secret)
    assert.equal(repo.snapshot().connections[0].source_app, 'Codex')
    assert.equal(repo.snapshot().connections[0].source_provider, undefined)
    cc.exec("UPDATE providers SET name='renamed' WHERE id=1")
    fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ currentProviderCodex: 2 }))
    const updated = importer.scan()
    assert.equal(updated.items[0].current, true)
    assert.equal(updated.items[0].official, true)
    assert.equal(updated.unavailable[0].app, 'Claude Code')
    assert.equal(importer.scan().items.filter((i) => i.duplicate).length, 2)
    assert(!JSON.stringify(repo.snapshot()).includes(key))
    assert.equal(cc.prepare('SELECT COUNT(*) AS n FROM providers').get().n, 3)
  } finally {
    cc.close()
  }
})
test('multiple skills use a catalog, fetch the current private copy on demand and recheck grants', async (t) => {
  const { call, repo, lib, keys } = fixture(t)
  const c = await call('saveConnection', connection)
  const def = { ...staff, connection: c, skills: [1, 2] }
  const id = await call('saveStaff', def)
  const s = await call('skill', { id: 1 })
  await call('customize', { employee: id, id: 1, body: s.body + '\nprivate-marker' })
  const a = actions({
    store: repo,
    thread: { employee: id },
    library: lib,
    vault: keys,
    signal: new AbortController().signal,
    log: () => () => {},
  })
  assert(!a.system.includes('private-marker'))
  assert(a.system.includes(s.name))
  assert.match(await a.invoke('skill_read', { name: s.name }, '1'), /private-marker/)
  await call('saveStaff', { ...def, id, skills: [2] })
  await assert.rejects(a.invoke('skill_read', { name: s.name }, '2'), /授权/)
})
test('long history uses a cached summary, pages retain originals and retries keep one user message', async (t) => {
  let summaries = 0,
    normal = 0
  const { call, repo } = fixture(t, {
    provider: async (o) => {
      if (o.system.startsWith('只总结')) {
        summaries++
        assert.equal(o.tools.length, 0)
        o.delta('summary-test')
        return
      }
      normal++
      assert(o.messages[0].content.includes('summary-test'))
      assert.equal(o.messages.filter((m) => m.content === 'current').length, 1)
      assert(!o.messages.some((m) => m.content === 'reply-1'))
      o.usage({ input: 10, output: 2, total: 12 })
      o.delta('reply-' + normal)
    },
  })
  const c = await call('saveConnection', connection)
  const employee = await call('saveStaff', { ...staff, connection: c })
  const id = await call('createThread', { employee, connection: c, model: 'test' })
  for (let i = 0; i < 60; i++) repo.addMessage(id, i % 2 ? 'assistant' : 'user', '中'.repeat(1000))
  await call('send', { id, text: 'current' })
  const first = await call('select', { id })
  assert.equal(first.messages.length, 40)
  assert(first.more)
  assert.equal(first.messages.at(-1).tokens.total, 12)
  const rest = await call('history', { id, before: first.messages[0].id })
  assert.equal(rest.messages.length, 22)
  assert.equal(rest.more, false)
  assert.equal(rest.messages[0].content, '中'.repeat(1000))
  await call('send', { id, retry: first.messages.at(-1).id })
  assert.equal(summaries, 1)
  assert.equal(repo.history(id).filter((m) => m.content === 'current').length, 1)
  assert.equal(repo.history(id).at(-2).state, 'superseded')
  assert.equal(repo.history(id).at(-1).content, 'reply-2')
})
test('temporary HTTP errors retry before generation but never replay an executed tool', async (t) => {
  let requests = 0,
    invocations = 0
  const server = http.createServer((req, res) => {
    req.resume()
    requests++
    if (requests !== 2) {
      res.writeHead(503, { 'retry-after': '0' })
      res.end()
      return
    }
    res.writeHead(200, { 'content-type': 'text/event-stream' })
    const delta = (part, finish_reason = null) =>
      'data: ' +
      JSON.stringify({ choices: [{ delta: { tool_calls: [part] }, finish_reason }] }) +
      '\n\n'
    res.end(
      delta({ index: 0, id: 'once', function: { name: 'probe', arguments: '{"x":' } }) +
        delta({ index: 0, function: { arguments: '1}' } }, 'tool_calls') +
        'data: [DONE]\n\n',
    )
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  await assert.rejects(
    api({
      connection: { kind: 'chat', url: 'http://127.0.0.1:' + server.address().port },
      model: 'test',
      system: '',
      messages: [],
      tools: [],
      delta: () => {},
      signal: AbortSignal.timeout(6000),
      invoke: async (name, args, id) => {
        invocations++
        assert.equal(name, 'probe')
        assert.deepEqual(args, { x: 1 })
        assert.equal(id, 'once')
        return 'done'
      },
    }),
    /HTTP 503/,
  )
  assert.equal(requests, 3)
  assert.equal(invocations, 1)
})
test('stream survives reopening mid-turn and stop preserves partial text', async (t) => {
  let start
  const started = new Promise((resolve) => (start = resolve))
  const { call } = fixture(t, {
    provider: async (o) => {
      o.delta('partial')
      start()
      await new Promise((resolve, reject) =>
        o.signal.addEventListener('abort', () => reject(o.signal.reason), { once: true }),
      )
    },
  })
  const c = await call('saveConnection', connection)
  const employee = await call('saveStaff', { ...staff, connection: c })
  const id = await call('createThread', { employee, connection: c, model: 'test' })
  const pending = call('send', { id, text: 'start' })
  await started
  assert.equal((await call('select', { id })).answer, 'partial')
  await call('stop', { id })
  await assert.rejects(pending, /已中断/)
  const last = (await call('select', { id })).messages.at(-1)
  assert.equal(last.state, 'interrupted')
  assert.match(last.content, /partial/)
})

test('local Codex discovery fills an existing default-only connection without changing assignments', async (t) => {
  let sent
  const f = fixture(t, {
    modelDiscovery: async () => [
      { id: 'available', levels: ['low', 'high'] },
      { id: 'available', levels: ['low', 'high'] },
    ],
    provider: async ({ model, delta }) => {
      sent = model
      delta('OK')
    },
  })
  const id = await f.call('saveConnection', { name: 'Local', kind: 'codex', models: ['default'] })
  const employee = await f.call('saveStaff', { ...staff, connection: id, model: 'default' })
  const thread = await f.call('createThread', { employee, connection: id, model: 'default' })
  const catalog = await f.call('syncCodexModels', { id })
  assert.deepEqual(catalog.models, ['default', 'available'])
  assert.deepEqual(catalog.preferences.available.levels, ['low', 'high'])
  await f.call('test', { id, model: 'available' })
  assert.equal(sent, 'available')
  const restored = await f.reset().call('snapshot')
  assert.deepEqual(restored.connections[0].models, catalog.models)
  assert.equal(restored.staff[0].model, 'default')
  assert.equal(restored.threads.find((item) => item.id === thread).model, 'default')
})
test('local Codex discovery does not overwrite concurrent edits or modify a remote provider', async (t) => {
  const deferred = Promise.withResolvers()
  const f = fixture(t, { modelDiscovery: () => deferred.promise })
  const id = await f.call('saveConnection', { name: 'Local', kind: 'codex', models: ['default'] })
  const pending = f.call('syncCodexModels', { id })
  await f.call('saveConnection', { id, name: 'Local', kind: 'codex', models: ['chosen'] })
  deferred.resolve([{ id: 'available' }])
  await assert.rejects(pending, /已变更/)
  assert.deepEqual((await f.call('snapshot')).connections[0].models, ['chosen'])
  const remote = await f.call('saveConnection', connection)
  await assert.rejects(f.call('syncCodexModels', { id: remote }), /本机 Codex/)
})

test('project imports persist independently of threads and overrides never retarget messages', async (t) => {
  let folders
  const reads = []
  const seen = []
  const f = fixture(t, {
    pick: async (multi) => (multi ? folders : null),
    provider: async (o) => {
      seen.push(o.messages)
      reads.push(await o.invoke('project_read', { file: 'test.txt' }, 'read'))
      o.delta('完成')
    },
  })
  const { call, root } = f
  folders = ['A', 'B'].map((name) => path.join(root, name))
  folders.forEach((folder) => {
    fs.mkdirSync(folder)
    fs.writeFileSync(path.join(folder, 'test.txt'), path.basename(folder))
  })
  const [a, b] = await call('importProjects')
  assert.deepEqual(await call('importProjects'), [a, b])
  assert.equal((await call('snapshot')).activeProject, null)
  assert.equal((await call('snapshot')).projects.length, 2)
  await call('activateProject', { id: a })
  const c = await call('saveConnection', connection)
  const employee = await call('saveStaff', { ...staff, connection: c })
  const other = await call('saveStaff', { ...staff, connection: c })
  const opts = { employee, connection: c, model: 'test' }
  const first = await call('createThread', opts)
  await call('send', { id: first, text: '仅限 A' })
  const second = await call('createThread', { ...opts, project: b })
  await call('send', { id: second, text: '仅限 B' })
  assert(!JSON.stringify(seen[1]).includes('仅限 A'))
  const third = await call('createThread', { ...opts, employee: other })
  const plain = await call('createThread', { ...opts, project: null })
  assert.equal(f.repo.thread(first).project, a)
  assert.equal(f.repo.thread(second).project, b)
  assert.equal(f.repo.thread(third).project, a)
  assert.equal(f.repo.thread(plain).project, null)
  await assert.rejects(call('activateProject', { id: 9876 }))
  assert.equal((await call('snapshot')).activeProject, a)
  await call('activateProject', { id: b })
  const next = f.reset()
  assert.equal((await next.call('snapshot')).activeProject, b)
  assert.equal(next.repo.thread(first).directory, fs.realpathSync(folders[0]))
  await next.call('removeProject', { id: b })
  assert.equal((await next.call('snapshot')).activeProject, null)
  await assert.rejects(next.call('send', { id: second, text: '不可发送' }))
  await assert.rejects(next.call('createThread', { ...opts, project: b }))
  assert.equal((await next.call('select', { id: second })).messages[0].content, '仅限 B')
  assert.deepEqual(await next.call('importProjects'), [a, b])
  await next.call('send', { id: second, text: '继续 B' })
  assert(!JSON.stringify(seen[2]).includes('仅限 A'))
  await next.call('activateProject', { id: b })
  await next.call('send', { id: first, text: '继续 A' })
  assert.deepEqual(reads, ['A', 'B', 'B', 'A'])
})
