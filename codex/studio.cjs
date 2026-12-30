const fs = require('node:fs'),
  path = require('node:path')
const { randomUUID } = require('node:crypto')
const { Rpc, locate } = require('./rpc.cjs')
const { checkSandbox } = require('./terminal.cjs')
const { parse } = require('smol-toml')
const names = [
  'requirements',
  'architecture',
  'design',
  'industrial',
  'web',
  'backend',
  'mobile',
  'database',
  'testing',
  'review',
  'deployment',
  'knowledge',
].map((s) => 'deskfolk-' + s)
function identity(thread) {
  const spawn = thread.source?.subAgent?.thread_spawn
  const role = thread.agentRole || spawn?.agent_role
  const agentPath = spawn?.agent_path
  // Only a Codex role or a whole project task path may link a specialist.
  const pathName = /^\/root\/([a-z-]+)$/.exec(agentPath || '')?.[1]
  const name = role || pathName || ''
  return {
    slot: names.indexOf(name.startsWith('deskfolk-') ? name : 'deskfolk-' + name),
    agent: [thread.agentNickname || spawn?.agent_nickname, role, agentPath].filter(Boolean).join(' · '),
  }
}
const same = (a, b) => !!a && !!b && path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase()
const cut = (s, n = 200) => String(s ?? '').slice(0, n)
const statuses = { inProgress: '工作中', completed: '已完成', interrupted: '已中断', failed: '失败' }
const failed = (item) =>
  ['failed', 'declined'].includes(item.status) ||
  item.success === false ||
  (item.type === 'commandExecution' && item.exitCode != null && item.exitCode !== 0)
const observed = (turn, hadFailure = false) =>
  turn.status === 'completed' && (hadFailure || turn.items?.some(failed))
    ? '有工具失败'
    : turn.status === 'interrupted' && !turn.completedAt
      ? '未确认'
      : statuses[turn.status] || '未知'
const input = (text) => [{ type: 'text', text, text_elements: [] }]
const validId = (s) => typeof s === 'string' && /^[0-9a-f-]{36}$/i.test(s)
function project(base) {
  if (!base || !path.isAbsolute(base)) return ''
  try {
    const root = fs.realpathSync(base)
    return fs.statSync(path.join(root, 'AGENTS.md')).isFile() ? root : ''
  } catch {
    return ''
  }
}
function profile(dir, i) {
  if (i === 12)
    return {
      name: '主管',
      developer_instructions:
        '你是 Deskfolk 研发主管。遵循所选项目的 AGENTS.md，分析需求并按职责分工。仅在实际支持且有明确分派证据时报告子任务与角色。',
    }
  if (!Number.isInteger(i) || !names[i]) throw Error('无效的工位')
  const file = fs.realpathSync(path.join(dir, '.codex', 'agents', names[i] + '.toml'))
  if (path.relative(dir, file).startsWith('..') || path.isAbsolute(path.relative(dir, file)))
    throw Error('角色文件必须位于项目内')
  const p = parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
  if (p.name !== names[i] || !p.developer_instructions?.trim())
    throw Error('请检查 ' + names[i] + ' 配置')
  return p
}
function roles(dir) {
  return names.map((key, i) => {
    try {
      const p = profile(dir, i)
      return { key, ok: true, readOnly: !!p.sandbox_mode || [0, 1, 2, 3, 9].includes(i) }
    } catch {
      return { key, ok: false, readOnly: true }
    }
  })
}
const allowed = [
  'thread/list',
  'thread/start',
  'thread/resume',
  'thread/read',
  'thread/turns/list',
  'thread/queue/add',
  'thread/queue/list',
  'turn/start',
  'turn/steer',
  'turn/interrupt',
  'account/read',
]
const fail = (s) => {
  throw Error(s)
}
function message(item) {
  if (item.type === 'agentMessage') return item.text
  if (item.type === 'userMessage')
    return item.content
      .filter((c) => c.type === 'text')
      .map((x) => x.text)
      .join('\n')
  return ''
}
function action(item) {
  switch (item.type) {
    case 'commandExecution':
      return (
        (item.status === 'declined' ? '已拒绝，未执行 · ' : '运行命令 · ') +
        cut(item.command, 380) +
        (item.exitCode != null ? ' · 退出码 ' + item.exitCode : '') +
        (item.aggregatedOutput ? '\n' + cut(item.aggregatedOutput, 4000) : '')
      )
    case 'dynamicToolCall':
      return (
        '工具 · ' +
        item.tool +
        (item.tool === 'deskfolk_read_source' ? ' · ' + cut(item.arguments?.path) : '')
      )
    case 'fileChange':
      return '文件改动 · ' + (item.changes || []).map((c) => c.path).join('、')
    case 'mcpToolCall':
      return '工具 · ' + item.server + ' / ' + item.tool
    case 'collabAgentToolCall':
      return '团队协作 · ' + item.tool
    case 'subAgentActivity': {
      const activity = { started: '启动', interacted: '交互', interrupted: '中断', completed: '结束' }
      return '子任务' + (activity[item.kind] || '更新') + ' · ' + (item.agentPath || item.agentThreadId)
    }
    case 'webSearch':
      return '正在检索'
    case 'plan':
      return '执行计划'
    default:
      return ''
  }
}
class Studio {
  constructor({ dataDir, candidates, publish, approve, watchId }) {
    this.watchId = watchId
    this.file = path.join(dataDir, 'codex-studio.json')
    this.publish = publish
    this.approve = approve
    this.known = {}
    this.available = new Map()
    let saved
    try {
      saved = JSON.parse(fs.readFileSync(this.file, 'utf8'))
      this.known = saved.threads || {}
    } catch {}
    const dir = [saved?.dir, ...candidates].map(project).find(Boolean) || ''
    // Upgrade 0.2.0 only from this user's own Deskfolk history. Explicit removal stays empty.
    if (same(dir, saved?.dir)) {
      const previous = Object.keys(this.known)
        .reverse()
        .find((id) => same(this.known[id]?.dir, dir))
      this.lastId = saved.watchId === undefined ? previous : saved.watchId
    }
    this.state = {
      dir,
      roles: dir ? roles(dir) : [],
      connection: '未连接',
      account: '',
      sessions: [],
      task: null,
      error: '',
    }
  }
  save() {
    const threads = Object.fromEntries(Object.entries(this.known).slice(-200))
    this.lastId = this.state.task?.id || null
    fs.writeFileSync(
      this.file,
      JSON.stringify({ dir: this.state.dir, threads, watchId: this.lastId }),
      'utf8',
    )
  }
  push() {
    if (!this.pending)
      this.pending = setTimeout(() => {
        this.pending = null
        this.publish(this.state)
      }, 75)
  }
  line(t, kind, text, id = randomUUID(), at = Date.now()) {
    if (!text) return
    const old = t.feed.find((e) => e.id === id)
    if (old) {
      old.text = cut(text, 120000)
      old.kind = kind
      old.at = at
    } else t.feed.push({ kind, id, text: cut(text, 120000), at })
    if (t.feed.length > 75) t.feed.splice(0, t.feed.length - 75)
  }
  async call(method, params) {
    if (!allowed.includes(method) || !this.rpc || this.rpc.dead) fail('请先连接 Codex')
    return this.rpc.request(method, params)
  }
  get busy() {
    return (
      this.state.task?.owned &&
      ['启动中', '工作中', '待授权', '中断中', '状态待核实'].includes(this.state.task.status)
    )
  }
  async connect() {
    if (this.busy) fail('请先结束当前任务')
    this.detach()
    this.rpc?.stop()
    this.state.account = ''
    this.state.error = ''
    this.state.connection = '连接中'
    this.state.terminal = ''
    this.push()
    const rpc = (this.rpc = new Rpc(locate(), this.state.dir))
    rpc.on('event', (m, p) => this.event(m, p))
    rpc.on('request', (m) => this.respond(rpc, m))
    rpc.on('disconnect', (reason) => {
      if (this.rpc !== rpc) return
      this.state.connection = '已断开'
      this.state.error = reason
      if (this.state.task) this.state.task.status = '连接断开'
      clearInterval(this.poll)
      this.push()
    })
    await rpc.init()
    const auth = await this.call('account/read', {})
    if (!auth.account && auth.requiresOpenaiAuth !== false)
      fail('请先在本机 Codex 登录，再点击重新连接。')
    this.state.account = auth.account?.type === 'chatgpt' ? 'ChatGPT' : auth.account?.type || '本地配置'
    this.state.connection = '已连接'
    this.push()
  }
  async respond(rpc, m) {
    const t = this.state.task,
      p = m.params || {}
    let result, err
    try {
      const command = m.method === 'item/commandExecution/requestApproval',
        change = m.method === 'item/fileChange/requestApproval'
      if (command || change) {
        let accepted = false
        if (
          t?.owned &&
          t.writable &&
          p.threadId === t.id &&
          p.turnId === t.turn &&
          t.status === '工作中'
        ) {
          t.status = '待授权'
          this.push()
          try {
            accepted = await this.approve({
              command: command ? p.command : null,
              reason: p.reason,
              cwd: p.cwd || this.state.dir,
              root: p.grantRoot,
              change,
            })
          } finally {
            if (t.status === '待授权') t.status = '工作中'
            else accepted = false
          }
        }
        result = { decision: accepted ? 'accept' : 'decline' }
        if (t) this.line(t, '授权', accepted ? '已允许本次操作' : '未授权此操作')
      } else if (m.method === 'item/permissions/requestApproval')
        result = { permissions: {}, scope: 'turn' }
      else if (m.method === 'item/tool/requestUserInput') result = { answers: {} }
      else err = { code: -32601, message: 'Studio does not support this request' }
    } catch {
      err = { code: -32603, message: 'Approval unavailable' }
    }
    if (!rpc.dead) rpc.write(err ? { id: m.id, error: err } : { id: m.id, result })
    this.push()
  }
  detach() {
    clearInterval(this.poll)
    this.state.task = null
    this.state.sessions = []
    this.available.clear()
    this.push()
  }
  async choose(dir) {
    if (this.busy) fail('请先结束当前任务')
    const root = project(dir)
    if (!root) fail('请选择根目录包含 AGENTS.md 的可信项目')
    this.detach()
    this.state.dir = root
    this.state.terminal = ''
    this.state.roles = roles(root)
    this.save()
    if (this.rpc) await this.dispatch('connect')
  }
  async watchThread(id) {
    if (!validId(id) || !this.state.dir) return
    await this.list()
    if (this.available.has(id)) return this.open(id)
    fail('未在当前账号的 项目中找到指定会话，请手动选择。')
  }
  async list() {
    const dir = this.state.dir
    if (!dir) fail('请先选择 项目目录')
    const cwd = dir
    const { data } = await this.call('thread/list', {
      cwd,
      currentAccountOnly: true,
      limit: 40,
      sourceKinds: ['cli', 'vscode', 'appServer', 'exec', 'unknown'],
      sortKey: 'updated_at',
    })
    this.available.clear()
    this.state.sessions = []
    for (const s of data) {
      if (!same(s.cwd, cwd) || !validId(s.id)) continue
      this.available.set(s.id, s)
      this.state.sessions.push({
        id: s.id,
        title: cut(s.name || s.preview || s.id, 75),
        updated: s.updatedAt,
        owned: this.known[s.id]?.dir === dir,
      })
    }
  }
  fresh(id, slot, title, writable, owned) {
    return {
      id,
      slot,
      title: cut(title, 120),
      writable,
      owned,
      turn: '',
      status: '启动中',
      model: '',
      feed: [],
      tokens: 0,
      child: {},
      queued: 0,
    }
  }
  params(slot, writable) {
    const cwd = this.state.dir
    if (!cwd || !same(project(cwd), cwd)) fail('请先选择有效的 项目目录')
    const p = profile(cwd, slot)
    if (writable && slot !== 12 && roles(cwd)[slot]?.readOnly) fail('该岗位仅支持只读任务')
    return {
      cwd,
      approvalPolicy: writable ? 'on-request' : 'never',
      approvalsReviewer: 'user',
      sandbox: writable ? 'workspace-write' : 'read-only',
      developerInstructions: [
        'Deskfolk。岗位配置 ' + p.name + '。',
        p.developer_instructions,
        '命令无响应或终端初始化失败时停止重试，报告具体失败步骤。不要为了规避超时申请沙箱外执行。未执行或未验证的构建不可报告为成功。',
        '遵循项目 AGENTS.md。未经用户本次明确授权，禁止数据库写入、生产发布、推送、破坏性操作和外部消息。遇到这些操作先停止并列明影响向用户请示。不得绕过沙箱。用中文汇报执行证据。',
        writable
          ? '只允许在当前项目中按用户要求进行开发。'
          : '本轮只读，禁止任何写入和产生外部副作用的工具。',
      ].join('\n'),
    }
  }
  verify(r, params) {
    if (
      !same(r.cwd, params.cwd) ||
      r.sandbox?.type !== (params.sandbox === 'read-only' ? 'readOnly' : 'workspaceWrite') ||
      r.approvalPolicy !== params.approvalPolicy ||
      (params.sandbox === 'workspace-write' && r.approvalsReviewer !== 'user')
    )
      fail('Codex 返回的目录或权限与请求不符，已停止派工')
  }
  async checkTerminal(write = false) {
    const cwd = this.state.dir
    if (!cwd || !same(project(cwd), cwd)) fail('请先选择有效的 项目目录')
    const mode = write ? '项目读写' : '只读终端'
    this.state.terminal = '正在检查' + mode + '…'
    this.push()
    try {
      const elapsed = await checkSandbox(this.rpc, cwd, write)
      this.state.terminal = mode + '已通过 · ' + (elapsed / 1000).toFixed(2) + ' 秒'
    } catch (e) {
      this.state.terminal = mode + '未通过'
      fail(
        mode +
          '检查失败，未派发新任务。' +
          (e.message.includes('超时')
            ? '沙箱超时，请检查本机状态，无需放宽权限。'
            : cut(e.message, 180)),
      )
    } finally {
      this.push()
    }
  }
  async start(slot, text, writable) {
    if (this.busy) fail('已有任务在执行')
    const params = this.params(slot, writable)
    if (writable) await this.checkTerminal(true)
    const r = await this.call('thread/start', params)
    this.verify(r, params)
    this.detach()
    const t = (this.state.task = this.fresh(r.thread.id, slot, text, writable, true))
    t.model = r.model
    this.known[t.id] = { slot, dir: this.state.dir, writable }
    try {
      this.save()
    } catch (e) {
      t.status = '失败'
      throw e
    }
    await this.turn(t, text)
  }
  async turn(t, text) {
    t.status = '启动中'
    t.turn = ''
    clearInterval(this.poll)
    this.poll = setInterval(() => {
      if (
        this.state.task === t &&
        t.owned &&
        !this.lock &&
        (this.busy ||
          Object.values(t.child).some((c) =>
            ['等待记录', '工作中', '未确认', '状态待核实'].includes(c.status),
          ))
      ) {
        void this.childHistory(t)
      }
    }, 4500)
    this.push()
    try {
      const r = await this.call('turn/start', { threadId: t.id, input: input(text) })
      if (!t.turn) {
        t.turn = r.turn.id
        t.status = statuses[r.turn.status] || '工作中'
      }
    } catch (e) {
      if (!t.turn) t.status = e.message.includes('超时') ? '状态待核实' : '失败'
      throw e
    }
  }
  async history(t) {
    if (this.reading === t) return
    this.reading = t
    try {
      const r = await this.call('thread/turns/list', {
        threadId: t.id,
        sortDirection: 'desc',
        limit: 4,
        itemsView: 'full',
        deferImages: true,
      })
      if (t !== this.state.task || t.owned || !r.data?.length) return
      const latest = r.data[0]
      if (t.owned) return
      t.turn = latest.id
      t.status = observed(latest)
      t.synced = Date.now()
      t.feed = []
      for (const turn of r.data.slice().reverse()) {
        for (const item of turn.items) {
          const text = message(item)
          const at =
            item.completedAtMs || item.startedAtMs || (turn.completedAt || turn.startedAt || 0) * 1000
          if (text) this.line(t, item.type === 'userMessage' ? '我' : 'Codex', text, item.id, at)
          else this.line(t, failed(item) ? '失败' : '操作', action(item), item.id, at)
        }
        if (turn.error) this.line(t, '错误', turn.error.message)
      }
      t.childWarning = ''
      await this.childHistory(t)
      if (t.queued) {
        try {
          const q = await this.call('thread/queue/list', { threadId: t.id })
          t.queued = q.data.length
        } catch {}
      }
      this.push()
    } finally {
      if (this.reading === t) this.reading = null
    }
  }
  async childHistory(t) {
    if (this.scanning === t || this.state.task !== t) return
    this.scanning = t
    // Match structured Codex metadata, never text from messages or task summaries.
    try {
      const { data } = await this.call('thread/list', {
        parentThreadId: t.id,
        currentAccountOnly: true,
        sourceKinds: ['subAgent', 'subAgentThreadSpawn', 'subAgentOther', 'subAgentReview'],
        limit: 24,
      })
      t.childWarning = ''
      for (const s of data.slice().reverse()) {
        if (this.state.task !== t) return
        if (
          !validId(s.id) ||
          s.parentThreadId !== t.id ||
          !(same(s.cwd, this.state.dir) || same(s.cwd, t.sourceDir))
        )
          continue
        const old = t.child[s.id]
        if (old?.streaming && old.status === '工作中') continue
        if (
          old &&
          s.updatedAt != null &&
          old.updated === s.updatedAt &&
          ['已完成', '有工具失败', '失败', '已中断'].includes(old.status)
        )
          continue
        const r = await this.call('thread/turns/list', {
          threadId: s.id,
          sortDirection: 'desc',
          limit: 4,
          itemsView: 'full',
          deferImages: true,
        })
        if (this.state.task !== t) return
        const current = t.child[s.id]
        const latest = r.data[0]
        // A partial persisted turn must never roll back newer live output.
        if (
          current?.streaming &&
          (current.status === '工作中' ||
            (current.turn === latest?.id && current.status !== '状态待核实'))
        )
          continue
        if (!latest) {
          if (!current)
            t.child[s.id] = {
              ...this.fresh(s.id, -1, s.preview, false, false),
              ...identity(s),
              status: '等待记录',
            }
          continue
        }
        const stream = {
          id: s.id,
          ...identity(s),
          status: observed(latest),
          turn: latest.id,
          updated: s.updatedAt,
          title: cut(s.preview),
          model: s.model || current?.model || '',
          tokens: current?.tokens || 0,
          feed: [],
        }
        for (const turn of r.data.slice().reverse()) {
          if (turn !== latest && !turn.items.some((i) => i.type === 'agentMessage')) continue
          for (const item of turn.items) {
            if (turn !== latest && item.type !== 'agentMessage') continue
            const at =
              item.completedAtMs || item.startedAtMs || (turn.completedAt || turn.startedAt || 0) * 1000
            const msg = message(item)
            this.line(
              stream,
              msg
                ? item.type === 'userMessage'
                  ? '任务'
                  : turn === latest
                    ? 'Codex'
                    : '历史回复'
                : failed(item)
                  ? '失败'
                  : '操作',
              msg || action(item),
              item.id,
              at,
            )
          }
          if (turn === latest && turn.error) this.line(stream, '错误', turn.error.message)
        }
        t.child[s.id] = stream
      }
    } catch {
      t.childWarning = '未能刷新子任务记录'
    } finally {
      if (this.scanning === t) this.scanning = null
      if (this.state.task === t) this.push()
    }
  }
  async open(id) {
    if (this.busy) fail('请先结束当前任务')
    const listed = this.available.get(id)
    if (!listed) fail('请刷新会话列表后重试')
    const { thread } = await this.call('thread/read', { threadId: id, includeTurns: false })
    if (!same(thread.cwd, listed.cwd)) fail('会话目录已经改变')
    clearInterval(this.poll)
    const meta = this.known[id]
    const owned = meta?.dir === this.state.dir && same(thread.cwd, this.state.dir)
    const i = identity(thread).slot
    const t = (this.state.task = this.fresh(
      id,
      owned ? meta.slot : i < 0 ? 12 : i,
      thread.name || thread.preview || id,
      !!(owned && meta.writable),
      false,
    ))
    t.model = thread.model || ''
    t.status = '等待记录'
    t.sourceDir = thread.cwd
    await this.history(t)
    t.resumable = !!owned
    this.save()
    this.poll = setInterval(() => {
      if (t === this.state.task && !t.owned && !this.lock)
        this.history(t).catch((e) => {
          t.status = '同步异常'
          this.state.error = cut(e.message)
          this.push()
        })
    }, 4500)
  }
  async send(text) {
    const t = this.state.task
    if (!t) fail('请选择任务')
    if (t.owned && t.writable && !this.busy) await this.checkTerminal(true)
    if (!t.owned) {
      if (!t.resumable || !['已完成', '有工具失败', '失败', '已中断'].includes(t.status)) {
        const result = await this.call('thread/queue/add', {
          threadId: t.id,
          input: input(text),
          clientUserMessageId: randomUUID(),
        })
        if (!result.queuedSubmission) fail('未确认消息入队，请在 Codex 中核对')
        t.queued++
        return
      }
      const params = this.params(t.slot, t.writable)
      if (t.writable) await this.checkTerminal(true)
      const r = await this.call('thread/resume', { threadId: t.id, ...params })
      this.verify(r, params)
      if (r.thread.turns?.at(-1)?.status === 'inProgress') fail('该会话正在运行，请等待同步')
      clearInterval(this.poll)
      t.owned = true
    }
    if (t.status === '工作中' && t.turn) {
      await this.call('turn/steer', { threadId: t.id, expectedTurnId: t.turn, input: input(text) })
    } else if (!this.busy) await this.turn(t, text)
    else fail('当前状态无法追加，请稍后重试')
  }
  async interrupt() {
    const t = this.state.task
    if (!t?.owned || !t.turn || t.status !== '工作中') fail('只能中断当前工作室正在执行的任务')
    const old = t.turn
    t.status = '中断中'
    this.push()
    try {
      await this.call('turn/interrupt', { threadId: t.id, turnId: old })
    } catch (e) {
      if (t.status === '中断中') t.status = '工作中'
      throw e
    }
  }
  event(m, p) {
    const t = this.state.task
    if (!t?.owned) return
    const id = p.threadId ?? p.thread?.id
    if (m === 'thread/started' && p.thread.parentThreadId === t.id) {
      const agent = identity(p.thread)
      if (validId(id))
        t.child[id] = {
          id,
          ...agent,
          status: '已连接',
          title: p.thread.preview || '',
          feed: [],
          tokens: 0,
          model: p.thread.model || '',
          ...t.child[id],
          ...(agent.slot >= 0 ? agent : {}),
        }
    }
    if (t.child[id]) {
      if (m === 'turn/started' || m === 'item/agentMessage/delta') t.child[id].streaming = true
      this.record(t.child[id], m, p)
      return
    }
    if (id !== t.id) return
    this.record(t, m, p)
    if (p.item?.type === 'subAgentActivity' || m === 'turn/completed') void this.childHistory(t)
  }
  record(t, m, p) {
    if (m === 'turn/started') {
      t.hadFailure = false
      t.turn = p.turn.id
      t.status = '工作中'
    }
    if ((p.turnId || p.turn?.id) && t.turn && (p.turnId || p.turn.id) !== t.turn) return
    if (m === 'item/agentMessage/delta') {
      const prev = t.feed.find((e) => e.id === p.itemId)
      this.line(t, 'Codex', (prev?.text || '') + p.delta, p.itemId)
    } else if (m === 'item/started' || m === 'item/completed') {
      const item = p.item
      if (m === 'item/completed' && failed(item)) t.hadFailure = true
      const text = message(item)
      if (text) this.line(t, item.type === 'userMessage' ? '我' : 'Codex', text, item.id)
      else if (action(item)) {
        this.line(
          t,
          m === 'item/started' ? '执行' : failed(item) ? '失败' : '操作',
          action(item),
          item.id,
        )
      }
    } else if (m === 'thread/tokenUsage/updated') t.tokens = p.tokenUsage.total.totalTokens
    else if (m === 'turn/completed') {
      t.status = observed(p.turn, t.hadFailure)
      if (p.turn.error) this.line(t, '错误', p.turn.error.message)
      for (const c of Object.values(t.child || {})) if (c.status === '工作中') c.status = '状态待核实'
    } else if (m === 'error') this.line(t, '错误', p.error?.message)
    else if (m !== 'turn/started') return
    this.push()
  }
  async dispatch(op, a = {}) {
    if (op === 'state') return this.state
    if (this.lock) fail('正在处理上一项操作，请稍候')
    this.lock = true
    this.state.error = ''
    try {
      if (
        ['start', 'send'].includes(op) &&
        (typeof a.text !== 'string' || !a.text.trim() || a.text.length > 10000)
      )
        fail('请输入 1 至 10000 字的任务')
      if (
        ['send', 'interrupt', 'leave'].includes(op) &&
        (!this.state.task || this.state.task.id !== a.id)
      )
        fail('会话已切换，请重新确认任务')
      switch (op) {
        case 'connect':
          await this.connect()
          if (this.watchId || this.lastId) {
            const id = this.watchId || this.lastId
            this.watchId = ''
            try {
              await this.watchThread(id)
            } catch (e) {
              this.state.error = cut(e.message)
            }
          }
          break
        case 'check':
          if (this.busy) fail('请先等待当前任务结束')
          await this.checkTerminal(a.writable === true)
          break
        case 'list':
          await this.list()
          break
        case 'open':
          await this.open(a.id)
          break
        case 'start':
          await this.start(a.slot, a.text.trim(), a.writable === true)
          break
        case 'send':
          await this.send(a.text.trim())
          break
        case 'interrupt':
          await this.interrupt()
          break
        case 'leave':
          if (this.busy) fail('请先结束当前任务')
          this.detach()
          this.save()
          break
        default:
          fail('未知操作')
      }
    } catch (e) {
      if (op === 'connect') {
        this.rpc?.stop()
        this.state.connection = '未连接'
      }
      this.state.error = cut(e.message, 420)
      throw e
    } finally {
      this.lock = false
      this.push()
    }
    return this.state
  }
  stop() {
    clearInterval(this.poll)
    this.rpc?.stop()
    clearTimeout(this.pending)
  }
}
module.exports = { Studio, project, roles }
