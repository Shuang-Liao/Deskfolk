const fs = require('node:fs')
const path = require('node:path')
const { randomUUID, randomBytes, createHash } = require('node:crypto')
const { check, field, bounded, within, safeFile } = require('../workspace/common.cjs')
const { transaction } = require('../database/migrate.cjs')
const { validateCall } = require('../../mcp/protocol.cjs')
const digest = (value) => createHash('sha256').update(value).digest('hex')
const MAX_RUNNING = 4
function requestDigest(name, args) {
  return digest(
    JSON.stringify([name, args], (_, v) =>
      v && typeof v === 'object' && !Array.isArray(v)
        ? Object.fromEntries(
            Object.keys(v)
              .sort()
              .map((k) => [k, v[k]]),
          )
        : v,
    ),
  )
}

function checkJobs(items, members, existing = []) {
  const keys = new Set(existing.map((j) => j.job))
  const pending = new Map()
  for (const item of items) {
    check(
      members.some((m) => m.key === item.member),
      '未知成员 ' + item.member,
    )
    check(!keys.has(item.key) && !pending.has(item.key), '分工编号重复')
    pending.set(item.key, item.dependsOn || [])
  }
  while (pending.size) {
    const next = [...pending].find(([, deps]) => deps.every((k) => keys.has(k)))
    check(next, '分工存在循环或缺失的依赖')
    keys.add(next[0])
    pending.delete(next[0])
  }
}
function directory(input) {
  if (input == null) return null
  check(path.isAbsolute(input) && !/^[/\\]{2}/.test(input), '请选择本机项目绝对路径')
  const root = fs.realpathSync(input)
  check(root !== path.parse(root).root && fs.statSync(root).isDirectory(), '请选择具体项目文件夹')
  return root
}
function service({ db, store, send, stop, publish, signal, resources }) {
  const { all, row, run } = store
  const find = (sql, ...args) => db.prepare(sql).get(...args)
  const get = (id) => row('SELECT * FROM team_tasks WHERE id=?', id)
  const jobs = (id) => all('SELECT * FROM task_jobs WHERE task=? ORDER BY id', id)
  const members = (id) => all('SELECT * FROM task_members WHERE task=?', id)
  const setting = (k) => find('SELECT value FROM team_settings WHERE key=?', k)?.value
  const event = (task, kind, detail = '') =>
    run(
      'INSERT INTO task_events(task,created,kind,detail) VALUES(?,?,?,?)',
      task,
      Date.now(),
      kind,
      detail,
    )
  const owners = new Set()
  // Session grants are local decisions. They never come from MCP arguments or the saved plan.
  const fullAccess = new Set()
  const prompts = new Map()
  function setAccess(id, enabled) {
    if (enabled) fullAccess.add(id)
    else fullAccess.delete(id)
    event(id, 'approval', enabled ? '本任务已分配的 MCP 工具完全访问' : '恢复逐次确认')
  }
  function askTool(task, config, detail, abort) {
    abort.throwIfAborted()
    if (fullAccess.has(task.id)) return true
    const id = randomUUID()
    const plan = JSON.parse(task.plan)
    const scope = plan.members
      .filter((m) => m.toolNames.length)
      .map((m) => m.name + ' · ' + m.toolNames.join('、'))
    const request = { id, task: task.id, goal: task.goal, person: config.name, scope, ...detail }
    event(task.id, 'approval', config.name + ' · ' + detail.tool + ' 等待授权')
    return new Promise((resolve) => {
      const cancel = () => finish(false)
      function finish(allowed) {
        abort.removeEventListener('abort', cancel)
        prompts.delete(id)
        resolve(allowed)
        if (!signal.aborted) publish({ toolPrompt: true })
      }
      prompts.set(id, { request, finish })
      abort.addEventListener('abort', cancel, { once: true })
      publish({ toolPrompt: true, team: true })
    })
  }
  const installing = new Map()
  const running = new Map()
  // Keep scene snapshots small. Chat text, model credentials and tool results
  // are never needed to draw the office or the assignment queue.
  function progress() {
    const tasks = all(
      "SELECT id,goal,state,plan FROM team_tasks WHERE state!='closed' ORDER BY updated DESC",
    )
    return tasks.map(({ id, goal, state, plan }) => {
      const p = JSON.parse(plan)
      const staff = members(id)
      const history = all(
        'SELECT member,job,state,dependencies,substr(instruction,1,120) instruction FROM task_jobs WHERE task=? ORDER BY id',
        id,
      )
      const replaced = new Set(p.replacements?.map((r) => r.previous))
      const rows = history.filter((j) => !replaced.has(j.job))
      const byKey = new Map(rows.map((j) => [j.job, j]))
      const done = (items) => items.filter((j) => j.state === 'done').length
      const waitingOn = (j) =>
        JSON.parse(j.dependencies).filter((key) => byKey.get(key)?.state !== 'done')
      const people = p.members.map(({ key, name, role }) => {
        const member = staff.find((m) => m.member === key)
        const mine = rows.filter((j) => j.member === key)
        const next =
          mine.find((j) => j.state === 'running') ||
          mine.find((j) => j.state === 'queued' && !waitingOn(j).length) ||
          mine.find((j) => j.state === 'queued') ||
          mine.at(-1)
        const waits = next?.state === 'queued' ? waitingOn(next) : []
        const waitingFor = waits.map(
          (job) => p.members.find((m) => m.key === byKey.get(job)?.member)?.role || job,
        )
        return {
          key,
          name,
          role,
          employee: member?.employee ?? null,
          done: done(mine),
          total: mine.length || p.assignments.filter((a) => a.member === key).length,
          job: next?.job || '',
          instruction: next?.instruction || '',
          state: waits.length ? 'waiting' : next?.state || 'idle',
          waitingFor: [...new Set(waitingFor)],
          upstream: next
            ? JSON.parse(next.dependencies)
                .map((k) => staff.find((s) => s.member === byKey.get(k)?.member)?.employee)
                .filter(Boolean)
            : [],
          activity: next?.state === 'running' ? running.get(member?.thread)?.activity || '' : '',
        }
      })
      return {
        id,
        goal,
        state,
        done: done(rows),
        total: rows.length || p.assignments.length,
        people,
      }
    })
  }
  const notify = () => {
    if (!signal.aborted) publish({ team: true, started: true })
  }
  function transition(id, state, detail = '') {
    run(
      'UPDATE team_tasks SET state=?,revision=revision+1,updated=? WHERE id=?',
      state,
      Date.now(),
      id,
    )
    event(id, state, detail)
  }
  function catalog() {
    const s = store.snapshot()
    const models = s.connections
      .filter((c) => c.enabled)
      .flatMap((c) =>
        c.models.map((model) => ({
          modelRef: c.id + ':' + model,
          name: c.name,
          model,
        })),
      )
    const available = s.staff.filter(
      (p) => !find('SELECT 1 FROM task_members WHERE employee=? AND temporary=1', p.id),
    )
    return {
      models,
      defaultModel: setting('model') || null,
      employees: available.map(({ id, name, role }) => ({ id, name, role })),
      skills: s.skills.map(({ id, name, description, version }) => ({
        id,
        name,
        description,
        version,
      })),
      tools: s.servers.flatMap((s) =>
        s.tools.map((t) => ({
          ref: s.id + ':' + t.name,
          server: s.name,
          name: t.name,
          description: t.description,
          readOnly: t.readOnly,
        })),
      ),
    }
  }
  function plan(args) {
    const c = catalog()
    const keys = new Set()
    const members = args.members.map((m, i) => {
      check(!keys.has(m.key), '角色标识重复')
      keys.add(m.key)
      const staff = m.employeeId
        ? check(
            c.employees.find((p) => p.id === m.employeeId),
            '正式员工不存在',
          )
        : null
      const modelRef = m.modelRef || c.defaultModel
      const model = check(
        c.models.find((x) => x.modelRef === modelRef),
        '请在团队任务中设置可用的默认模型或显式指定 modelRef',
      )
      return {
        ...m,
        name: field(staff?.name || m.name || m.role, '姓名', 30),
        role: field(m.role, '岗位', 60),
        style: i % 12,
        modelRef,
        connection: Number(modelRef.split(':')[0]),
        model: model.model,
        provider: model.name,
        skills: m.skills || [],
        tools: m.tools || [],
        skillNames: (m.skills || []).map(
          (id) =>
            check(
              c.skills.find((s) => s.id === id),
              '技能不可用',
            ).name,
        ),
        toolNames: (m.tools || []).map((ref) => {
          const t = check(
            c.tools.find((t) => t.ref === ref),
            '工具不可用',
          )
          return t.server + ' / ' + t.name
        }),
      }
    })
    checkJobs(args.assignments, members)
    return { members, assignments: args.assignments }
  }
  function fingerprint(m) {
    const c = store.connection(m.connection)
    check(c.enabled && JSON.parse(c.models).includes(m.model), '模型不可用')
    const skills = m.skills.map((id) =>
      row('SELECT id,version,directory FROM skills WHERE id=?', id),
    )
    const servers = store.servers()
    const tools = m.tools.map((ref) => {
      const s = check(
        servers.find((s) => s.tools.some((t) => s.id + ':' + t.name === ref)),
        '工具已移除',
      )
      return [s.id, s.address, s.args, s.tools, s.trusted, s.envKey, s.secret]
    })
    return digest(JSON.stringify([c.id, c.kind, c.url, c.name, m.model, skills, tools]))
  }
  function describe(t) {
    const p = JSON.parse(t.plan)
    return {
      taskId: t.id,
      goal: t.goal,
      workspace: t.directory,
      state: t.state,
      revision: t.revision,
      summary: t.summary,
      updated: t.updated,
      members: p.members.map(({ key, name, role, modelRef }) => ({
        key,
        name,
        role,
        modelRef,
      })),
      jobs: all('SELECT id,job,member,state,error FROM task_jobs WHERE task=? ORDER BY id', t.id),
      events: all(
        'SELECT id,kind,detail,created FROM task_events WHERE task=? ORDER BY id DESC LIMIT 20',
        t.id,
      ),
    }
  }
  function queue(task, assignments) {
    for (const a of assignments)
      run(
        'INSERT INTO task_jobs(task,job,member,instruction,dependencies,state) VALUES(?,?,?,?,?,?)',
        task,
        a.key,
        a.member,
        a.instruction,
        JSON.stringify(a.dependsOn || []),
        'queued',
      )
  }
  function prepare(t, p) {
    for (const m of p.members) {
      const employee =
        m.employeeId ||
        store.saveStaff(
          {
            ...m,
            prompt: m.prompt || '按岗位分工完成任务，依据实际操作汇报成果和问题。',
            skills: [],
            grants: [],
          },
          true,
        )
      const thread = store.createThread(
        {
          employee,
          connection: m.connection,
          model: m.model,
          title: t.goal.slice(0, 100),
        },
        null,
        true,
      )
      run(
        'INSERT INTO task_members(task,member,employee,thread,temporary) VALUES(?,?,?,?,?)',
        t.id,
        m.key,
        employee,
        thread,
        m.employeeId ? 0 : 1,
      )
    }
    queue(t.id, p.assignments)
  }
  function approve(t, prepared) {
    check(
      prepared
        ? t.state === 'installing'
        : ['pending_approval', 'interrupted', 'install_failed'].includes(t.state) ||
            (t.state === 'blocked' && !owners.has(t.id)),
      '任务当前不可批准',
    )
    check(
      find('SELECT id FROM mcp_clients WHERE id=? AND revoked IS NULL', t.client),
      '客户端已撤销',
    )
    check(directory(t.directory) === t.directory, '项目目录发生变化')
    const p = prepared || JSON.parse(t.plan)
    for (const m of JSON.parse(t.plan).members)
      check(m.fingerprint === fingerprint(m), '资源配置变化，请重新提交')
    if (!prepared && p.installs?.length && !members(t.id).length) {
      transition(t.id, 'installing', '用户已确认安装清单')
      return
    }
    if (prepared) {
      for (const m of p.members) m.fingerprint = fingerprint(m)
      run('UPDATE team_tasks SET plan=? WHERE id=?', JSON.stringify(p), t.id)
    }
    if (!members(t.id).length) prepare(t, p)
    else
      run(
        "UPDATE task_jobs SET state='stopped',error='退出时中断，核实后请追加处理' WHERE task=? AND state='interrupted'",
        t.id,
      )
    event(t.id, 'approved', t.directory || '无目录')
    transition(t.id, 'running')
  }
  async function installApproved(t) {
    const controller = new AbortController()
    installing.set(t.id, controller)
    const abort = AbortSignal.any([controller.signal, signal])
    try {
      const p = JSON.parse(t.plan)
      await resources.apply(p, abort)
      abort.throwIfAborted()
      transaction(db, () => approve(get(t.id), p))
      owners.add(t.id)
    } catch (e) {
      fullAccess.delete(t.id)
      if (!abort.aborted)
        transition(t.id, 'install_failed', bounded(e.message || '资源安装失败', 500))
    } finally {
      installing.delete(t.id)
      notify()
      schedule()
    }
  }
  function submit(client, args) {
    const p = plan(args)
    p.installs = resources.describe(client, args.installs || [], p.members)
    for (const m of p.members) m.fingerprint = fingerprint(m)
    const id = randomUUID(),
      now = Date.now()
    run(
      'INSERT INTO team_tasks(id,client,goal,directory,state,plan,updated,created) VALUES(?,?,?,?,?,?,?,?)',
      id,
      client,
      args.goal,
      directory(args.workspace),
      'pending_approval',
      JSON.stringify(p),
      now,
      now,
    )
    event(id, 'pending_approval')
    return get(id)
  }
  function stopJobs(id) {
    fullAccess.delete(id)
    installing.get(id)?.abort()
    owners.delete(id)
    for (const j of running.values()) if (j.task === id) stop(j.thread)
    run(
      "UPDATE task_jobs SET state='stopped',error='已停止，已执行的操作不会自动撤销' WHERE task=? AND state IN ('queued','running','interrupted')",
      id,
    )
  }
  function finish(t) {
    stopJobs(t.id)
    for (const m of members(t.id))
      if (m.temporary) run('DELETE FROM staff_desks WHERE employee=?', m.employee)
    transition(t.id, 'closed')
  }
  function external({ token, name, args }) {
    const client = check(
      typeof token === 'string' &&
        find('SELECT id FROM mcp_clients WHERE digest=? AND revoked IS NULL', digest(token)),
      '客户端未配对或已撤销',
    ).id
    validateCall(name, args)
    if (name === 'studio_catalog') return catalog()
    if (name === 'studio_list_tasks')
      return {
        tasks: all(
          'SELECT id AS taskId,state,goal,updated,revision FROM team_tasks WHERE client=? AND updated<? ORDER BY updated DESC LIMIT 50',
          client,
          args.before ?? Number.MAX_SAFE_INTEGER,
        ),
      }
    if (name === 'studio_search_resources') return resources.search(client, args, catalog())
    const hash = requestDigest(name, args)
    if (args.requestId) {
      const prior = find(
        'SELECT digest,response FROM task_requests WHERE client=? AND request=?',
        client,
        args.requestId,
      )
      if (prior) {
        check(prior.digest === hash, 'requestId 已用于其他请求')
        return JSON.parse(prior.response)
      }
    }
    const t = args.taskId
      ? check(
          find('SELECT * FROM team_tasks WHERE id=? AND client=?', args.taskId, client),
          '任务不存在或无权访问',
        )
      : null
    if (name === 'studio_get_task') return describe(t)
    if (name === 'studio_get_results') {
      const items = all(
        'SELECT id,job,member,state,result,error FROM task_jobs WHERE task=? AND id>? ORDER BY id LIMIT 10',
        t.id,
        args.after || 0,
      )
      return {
        taskId: t.id,
        state: t.state,
        summary: t.summary,
        items: items.map((j) => ({
          ...j,
          files: all('SELECT file,version FROM task_outputs WHERE job=?', j.id),
        })),
        after: items.length === 10 ? items.at(-1).id : null,
      }
    }
    const output = transaction(db, () => {
      if (t)
        check(
          t.revision === args.revision && t.state !== 'closed',
          '任务版本已变化或已结束，请刷新',
        )
      let task = t
      if (name === 'studio_submit_task') task = submit(client, args)
      else if (name === 'studio_assign') {
        check(
          owners.has(t.id) && ['running', 'delivered', 'blocked', 'rework'].includes(t.state),
          '等待用户批准或提出返工要求',
        )
        const old = jobs(t.id)
        check(old.length + args.assignments.length <= 256, '分工数量超限')
        checkJobs(args.assignments, JSON.parse(t.plan).members, old)
        queue(t.id, args.assignments)
        transition(t.id, 'running', '追加分工')
      } else if (name === 'studio_request_review') {
        check(['delivered', 'blocked'].includes(t.state), '请等待本轮工作结束')
        const plan = JSON.parse(t.plan)
        const history = jobs(t.id)
        const used = new Set(plan.replacements?.flatMap((r) => [r.previous, r.replacement]))
        for (const r of args.replacements ?? []) {
          const before = history.find((j) => j.job === r.previous)
          const after = history.find((j) => j.job === r.replacement)
          check(
            before &&
              ['failed', 'blocked', 'stopped'].includes(before.state) &&
              after?.state === 'done' &&
              before.id < after.id &&
              before.member === after.member &&
              !used.has(r.previous) &&
              !used.has(r.replacement),
            '替代分工必须是同一成员后续独立交付的成果',
          )
          used.add(r.previous)
          used.add(r.replacement)
          ;(plan.replacements ??= []).push(r)
        }
        run(
          'UPDATE team_tasks SET summary=?,plan=? WHERE id=?',
          args.summary,
          JSON.stringify(plan),
          t.id,
        )
        transition(t.id, 'review')
      } else if (name === 'studio_stop_work') {
        check(['running', 'rework', 'installing'].includes(t.state), '当前无运行中的工作')
        stopJobs(t.id)
        transition(t.id, 'interrupted', '外部调用方已停止工作')
      } else throw Error('不支持的团队操作')
      const latest = get(task.id)
      const response = {
        taskId: latest.id,
        revision: latest.revision,
        state: latest.state,
      }
      run(
        'INSERT INTO task_requests VALUES(?,?,?,?,?)',
        client,
        args.requestId,
        hash,
        task.id,
        JSON.stringify(response),
      )
      return response
    })
    notify()
    schedule()
    return output
  }
  function local(op, d) {
    switch (op) {
      case 'teamPrompt':
        return prompts.values().next().value?.request ?? null
      case 'teamAnswer': {
        const prompt = check(prompts.get(d.id), '该工具请求已结束')
        const { task, person, tool } = prompt.request
        check(owners.has(task) && get(task).state === 'running', '任务授权已失效')
        check(['deny', 'once', 'full'].includes(d.mode), '未知授权方式')
        if (d.mode === 'full') {
          setAccess(task, true)
          for (const item of prompts.values()) if (item.request.task === task) item.finish(true)
        } else {
          event(
            task,
            'approval',
            person + ' · ' + tool + (d.mode === 'once' ? ' 仅本次允许' : ' 已拒绝'),
          )
          prompt.finish(d.mode === 'once')
        }
        break
      }
      case 'teamUninstall':
        resources.remove(d.source)
        break
      case 'teamDashboard':
        return {
          clients: all('SELECT id,name FROM mcp_clients WHERE revoked IS NULL'),
          model: setting('model') || '',
          resources: resources.inventory(),
          tasks: all(
            "SELECT t.id,t.goal,t.state,t.updated,c.name AS client FROM team_tasks t JOIN mcp_clients c ON c.id=t.client ORDER BY t.state='closed',t.updated DESC LIMIT 200",
          ),
        }
      case 'teamOutput': {
        const t = get(d.id)
        const output = check(
          find(
            'SELECT o.file,o.version FROM task_outputs o JOIN task_jobs j ON j.id=o.job WHERE j.task=? AND o.id=?',
            t.id,
            d.output,
          ),
          '找不到这份成果',
        )
        check(t.directory && directory(t.directory) === t.directory, '任务目录已变化')
        const target = within(t.directory, output.file)
        const bytes = safeFile(target)
        check(digest(bytes) === output.version, '文件已修改，无法预览该员工交付时的版本')
        return { target, text: bytes.toString('utf8') }
      }
      case 'teamDetails': {
        const t = get(d.id)
        return {
          ...describe(t),
          needsApproval: t.state === 'blocked' && !owners.has(t.id),
          fullAccess: fullAccess.has(t.id),
          plan: JSON.parse(t.plan),
          members: members(t.id),
          runs: all(
            'SELECT tm.member,r.id,r.name,r.state,r.elapsed FROM task_members tm JOIN messages m ON m.conversation=tm.thread JOIN tool_runs r ON r.message=m.id WHERE tm.task=? ORDER BY r.id DESC LIMIT 100',
            t.id,
          ),
          jobs: jobs(t.id).map((j) => ({
            ...j,
            files: all('SELECT id,file FROM task_outputs WHERE job=? ORDER BY id DESC', j.id),
          })),
        }
      }
      case 'teamPair': {
        const token = randomBytes(32).toString('hex'),
          id = randomUUID()
        run(
          'INSERT INTO mcp_clients(id,name,digest) VALUES(?,?,?)',
          id,
          field(d.name, '客户端名称', 64),
          digest(token),
        )
        return { id, token }
      }
      case 'teamModel': {
        check(
          catalog().models.some((m) => m.modelRef === d.modelRef),
          '模型不可用',
        )
        run("INSERT OR REPLACE INTO team_settings VALUES('model',?)", d.modelRef)
        break
      }
      case 'teamRevoke':
        transaction(db, () => {
          run('UPDATE mcp_clients SET revoked=? WHERE id=?', Date.now(), d.id)
          for (const t of all(
            "SELECT * FROM team_tasks WHERE client=? AND state NOT IN ('closed','pending_approval')",
            d.id,
          )) {
            stopJobs(t.id)
            transition(t.id, 'interrupted', '客户端已撤销')
          }
        })
        break
      case 'teamDecision': {
        const t = get(d.id)
        check(t.revision === d.revision && t.state !== 'closed', '任务状态已变化，请刷新')
        transaction(db, () => {
          switch (d.action) {
            case 'approve':
              approve(t)
              break
            case 'restrict':
              check(fullAccess.has(t.id), '当前已按次确认')
              setAccess(t.id, false)
              break
            case 'close':
              finish(t)
              break
            case 'stop':
              stopJobs(t.id)
              transition(t.id, 'interrupted', '用户停止')
              break
            case 'rework':
              check(t.state === 'review', '仅待验收的任务能返工')
              transition(
                t.id,
                owners.has(t.id) ? 'rework' : 'interrupted',
                field(d.feedback, '返工意见', 4000),
              )
              break
            case 'promote': {
              const m = check(
                members(t.id).find((m) => m.temporary && m.member === d.member),
                '未找到临时员工',
              )
              run('UPDATE task_members SET temporary=0 WHERE task=? AND member=?', t.id, m.member)
              event(t.id, 'promoted', m.member)
              break
            }
            default:
              throw Error('未知操作')
          }
        })
        if (d.action === 'approve') {
          const updated = get(t.id)
          if (d.fullAccess === true) setAccess(t.id, true)
          if (updated.state === 'installing') void installApproved(updated)
          else owners.add(t.id)
        }
        break
      }
      default:
        throw Error('未知团队操作')
    }
    notify()
    schedule()
  }
  let scheduled = false
  function schedule() {
    if (scheduled || signal.aborted) return
    scheduled = true
    setImmediate(() => {
      scheduled = false
      if (signal.aborted) return
      for (const task of all("SELECT * FROM team_tasks WHERE state='running' ORDER BY updated")) {
        if (!owners.has(task.id)) continue
        const tasks = jobs(task.id)
        const people = members(task.id)
        const plan = JSON.parse(task.plan)
        let blocked = false
        for (const j of tasks) {
          if (j.state !== 'queued') continue
          const deps = JSON.parse(j.dependencies).map((k) => tasks.find((x) => x.job === k))
          if (deps.some((d) => d.state !== 'done')) {
            blocked = true
            continue
          }
          const member = people.find((m) => m.member === j.member)
          if (running.has(member.thread) || running.size >= MAX_RUNNING) continue
          const m = plan.members.find((p) => p.key === j.member)
          if ([...running.values()].filter((x) => x.connection === m.connection).length >= 2)
            continue
          j.state = 'running'
          run("UPDATE task_jobs SET state='running' WHERE id=?", j.id)
          running.set(member.thread, {
            thread: member.thread,
            task: task.id,
            connection: m.connection,
            activity: '正在准备上下文',
          })
          notify()
          execute(task, j, member, m, deps)
        }
        if (
          !tasks.some((j) => j.state === 'running') &&
          (!tasks.some((j) => j.state === 'queued') || (blocked && running.size === 0))
        ) {
          if (blocked)
            run(
              "UPDATE task_jobs SET state='blocked',error='上游未交付' WHERE task=? AND state='queued'",
              task.id,
            )
          transition(task.id, tasks.every((j) => j.state === 'done') ? 'delivered' : 'blocked')
          notify()
        }
      }
    })
  }
  async function execute(task, job, member, config, deps) {
    const failures = new Map()
    const active = () =>
      check(
        !signal.aborted &&
          owners.has(task.id) &&
          get(task.id).state === 'running' &&
          find("SELECT 1 FROM task_jobs WHERE id=? AND state='running'", job.id),
        '任务授权已失效',
      )
    const policy = {
      ...config,
      approveTool: (detail, abort) => {
        active()
        return askTool(task, config, detail, abort)
      },
      progress(message) {
        const worker = running.get(member.thread)
        if (!worker || worker.activity === message || !owners.has(task.id)) return
        worker.activity = message
        notify()
      },
      directory: task.directory,
      active,
      report: (name, issue) => {
        if (issue) failures.set(name, issue)
        else failures.delete(name)
      },
      authorized: () => {
        active()
        check(config.fingerprint === fingerprint(config), '授权资源已更改')
      },
      file: (file, version) =>
        run('INSERT INTO task_outputs(job,file,version) VALUES(?,?,?)', job.id, file, version),
      approval: (detail) => {
        active()
        event(task.id, 'approval', detail)
        notify()
      },
    }
    try {
      policy.authorized()
      const input = [
        '共同目标：' + task.goal,
        '本次分工：' + job.instruction,
        ...deps.map(
          (d) => '上游结果 ' + d.job + '：\n' + bounded(d.result, Math.floor(40000 / deps.length)),
        ),
      ].join('\n')
      const result = await send({ id: member.thread, text: input }, policy)
      active()
      const issues = bounded([...failures.values()].join('；'), 500)
      run(
        'UPDATE task_jobs SET result=?,state=?,error=? WHERE id=?',
        bounded(result, 120000),
        issues ? 'failed' : 'done',
        issues,
        job.id,
      )
    } catch (e) {
      if (!signal.aborted)
        run(
          "UPDATE task_jobs SET state='failed',error=? WHERE id=? AND state='running'",
          bounded(e.message || '执行失败', 500),
          job.id,
        )
    } finally {
      running.delete(member.thread)
      if (!signal.aborted) {
        notify()
        schedule()
      }
    }
  }
  for (const t of all(
    "SELECT id FROM team_tasks WHERE state IN ('running','rework','delivered','installing')",
  )) {
    run(
      "UPDATE task_jobs SET state='interrupted',error='上次退出，操作结果待核实' WHERE task=? AND state='running'",
      t.id,
    )
    transition(t.id, 'interrupted', '请重新核对授权及已产生的成果')
  }
  return {
    progress,
    external,
    local,
    isThread: (id) => !!find('SELECT 1 FROM task_members WHERE thread=?', id),
  }
}
module.exports = { service }
