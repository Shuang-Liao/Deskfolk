const { transaction } = require('../database/migrate.cjs')
const { check, field, endpoint } = require('./common.cjs')
const { definition, connect } = require('./mcp.cjs')
const fs = require('node:fs')
const { effort, preferences } = require('./models.cjs')
const json = JSON.stringify
function repository(db, vault) {
  const all = (sql, ...args) => db.prepare(sql).all(...args)
  const row = (sql, ...args) => check(db.prepare(sql).get(...args), '记录不存在，请刷新')
  const run = (sql, ...args) => db.prepare(sql).run(...args)
  const connection = (id) =>
    check(
      db.prepare('SELECT * FROM connections WHERE id=?').get(id ?? null),
      '请先选择可用的 AI 接口',
    )
  const staff = (id) => row('SELECT * FROM staff_profiles WHERE id=?', id)
  const servers = () =>
    all('SELECT * FROM mcp_servers').map((s) => ({
      ...s,
      args: JSON.parse(s.args),
      tools: JSON.parse(s.tools),
      trusted: JSON.parse(s.trusted),
    }))
  const mask = ({ secret, source_provider, ...data }) => ({ ...data, hasSecret: !!secret })
  const threadSQL =
    'SELECT c.*,p.path AS directory FROM conversations c LEFT JOIN projects p ON c.project=p.id'
  const thread = (id) => row(threadSQL + ' WHERE c.id=?', id)
  const history = (id) => all('SELECT * FROM messages WHERE conversation=? ORDER BY id', id)
  function messages(id, before = Number.MAX_SAFE_INTEGER) {
    check(Number.isSafeInteger(before) && before > 0, '消息游标无效')
    const page = all(
      'SELECT * FROM messages WHERE conversation=? AND id<? ORDER BY id DESC LIMIT 41',
      id,
      before,
    )
    const messages = page
      .slice(0, 40)
      .reverse()
      .map((m) => ({ ...m, tokens: m.tokens ? JSON.parse(m.tokens) : null }))
    const runs = messages.length
      ? all(
          'SELECT t.* FROM tool_runs t JOIN messages m ON m.id=t.message WHERE m.conversation=? AND m.id>=? AND m.id<? ORDER BY t.id',
          id,
          messages[0].id,
          before,
        )
      : []
    return { messages, runs, more: page.length > 40 }
  }
  function snapshot() {
    return {
      staff: all(
        'SELECT s.* FROM staff_profiles s JOIN staff_desks d ON s.id=d.employee ORDER BY d.position',
      ).map((s) => ({ ...s, skills: JSON.parse(s.skills), grants: JSON.parse(s.grants) })),
      connections: all('SELECT * FROM connections').map((c) => ({
        ...mask(c),
        models: JSON.parse(c.models),
        preferences: JSON.parse(c.preferences),
      })),
      threads: all(threadSQL + ' ORDER BY opened DESC,c.id DESC').map(
        ({ summary, ...thread }) => thread,
      ),
      projects: all(
        'SELECT p.* FROM projects p JOIN workspace_projects w ON w.project=p.id ORDER BY p.id',
      ),
      activeProject: activeProject(),
      skills: all('SELECT id,name,source,description,version,category FROM skills'),
      copies: all('SELECT employee,skill FROM skill_copies'),
      servers: servers().map(mask),
    }
  }
  function saveConnection(d) {
    const old = d.id ? connection(d.id) : null
    const local = d.kind === 'codex'
    check(['chat', 'responses', 'codex'].includes(d.kind), '协议无效')
    const name = field(d.name, '名称'),
      url = local ? '' : endpoint(d.url)
    const models = [...new Set(d.models.map((m) => field(m, '模型')))]
    check(models.length > 0, '请输入至少一个模型')
    const same = old?.url === url && old.kind === d.kind
    const obsolete = old
      ? all('SELECT id,model FROM staff_profiles WHERE connection=?', d.id).filter(
          (p) => !same || !models.includes(p.model),
        )
      : []
    const historyAffected =
      old && !same && all('SELECT 1 FROM conversations WHERE connection=? LIMIT 1', d.id).length
    check(d.detach === true || !historyAffected, '已有会话，修改地址或协议前请确认原会话将只读')
    check(d.detach === true || !obsolete.length, '请确认清除相关员工的默认接口')
    const secret =
      local || d.clear ? null : d.token ? vault.seal(d.token) : same ? old.secret : null
    check(local || !old?.secret || same || d.clear || d.token, '地址改变后请重新输入密钥或清除')
    const data = [
      name,
      d.kind,
      url,
      json(models),
      preferences(
        { kind: d.kind, url },
        models,
        d.preferences ?? (same ? JSON.parse(old.preferences) : {}),
      ),
      secret,
      Number(d.enabled !== false && d.enabled !== 0),
    ]
    if (!old)
      return run(
        'INSERT INTO connections(name,kind,url,models,preferences,secret,enabled) VALUES(?,?,?,?,?,?,?)',
        ...data,
      ).lastInsertRowid
    return transaction(db, () => {
      for (const p of obsolete)
        run("UPDATE staff_profiles SET connection=NULL,model='',effort='' WHERE id=?", p.id)
      if (!same) {
        run('UPDATE conversations SET connection=NULL WHERE connection=?', d.id)
        run('UPDATE connections SET source_app=NULL,source_provider=NULL WHERE id=?', d.id)
      } else run('UPDATE conversations SET connection_name=? WHERE connection=?', name, d.id)
      run(
        'UPDATE connections SET name=?,kind=?,url=?,models=?,preferences=?,secret=?,enabled=? WHERE id=?',
        ...data,
        d.id,
      )
      return d.id
    })
  }
  function saveStaff(d) {
    const c = d.connection == null || d.connection === 0 ? null : connection(d.connection)
    if (c) {
      const previous = d.id ? staff(d.id) : null
      check(
        c.enabled || (previous?.connection === c.id && previous.model === d.model),
        '该接口已停用',
      )
      check(JSON.parse(c.models).includes(d.model), '请选择可用模型')
    }
    const allowed = new Set(servers().flatMap((s) => s.tools.map((t) => s.id + ':' + t.name)))
    check(Array.isArray(d.grants) && d.grants.every((g) => allowed.has(g)), '请重新选择工具')
    check(
      Array.isArray(d.skills) &&
        d.skills.every((id) => all('SELECT id FROM skills WHERE id=?', id).length),
      '技能不可用',
    )
    check(Number.isInteger(d.style) && d.style >= 0 && d.style < 12, '请选择人物形象')
    const values = [
      field(d.name, '姓名', 30),
      field(d.role, '岗位', 60),
      d.style,
      field(d.prompt, '角色提示词', 32000),
      c?.id ?? null,
      c ? d.model : '',
      c ? effort(c, d.model, d.effort ?? '') : '',
      json([...new Set(d.skills)]),
      json([...new Set(d.grants)]),
    ]
    return transaction(db, () => {
      if (d.id) {
        staff(d.id)
        run(
          'UPDATE staff_profiles SET name=?,role=?,style=?,prompt=?,connection=?,model=?,effort=?,skills=?,grants=? WHERE id=?',
          ...values,
          d.id,
        )
        return d.id
      }
      const id = run(
        'INSERT INTO staff_profiles(name,role,style,prompt,connection,model,effort,skills,grants) VALUES(?,?,?,?,?,?,?,?,?)',
        ...values,
      ).lastInsertRowid
      run(
        'INSERT INTO staff_desks(employee,position) SELECT ?,COALESCE(MAX(position)+1,0) FROM staff_desks',
        id,
      )
      return id
    })
  }
  function revoke(id) {
    for (const p of all('SELECT id,grants FROM staff_profiles')) {
      const grants = JSON.parse(p.grants).filter((g) => !g.startsWith(id + ':'))
      run('UPDATE staff_profiles SET grants=? WHERE id=?', json(grants), p.id)
    }
  }
  async function saveServer(d, confirm, signal) {
    const def = definition(d)
    const old = d.id ? check(servers().find((s) => s.id === d.id)) : null
    const same =
      old &&
      old.address === def.address &&
      old.kind === def.kind &&
      json(old.args) === json(def.args) &&
      old.envKey === def.envKey
    check(!old?.secret || same || d.clear || d.token, '服务变更后请重新输入或清除凭据')
    const secret = d.clear ? null : d.token ? vault.seal(d.token) : same ? old.secret : null
    if (def.kind === 'stdio')
      check(
        await confirm(
          '启动并信任此本地 MCP 服务？',
          def.address +
            '\n' +
            json(def.args) +
            '\n此程序以当前用户权限运行，仅连接可信服务。请勿在参数中填写密钥。',
        ),
        '已取消',
      )
    const tools = await connect(def, vault.reveal(secret), signal)
    check(tools.length, '服务没有可用工具')
    const unchanged = same && json(old.tools) === json(tools) && !d.clear && !d.token
    const trusted = unchanged
      ? tools.filter((t) => t.readOnly && d.trusted.includes(t.name)).map((t) => t.name)
      : []
    const data = [
      def.name,
      def.kind,
      def.address,
      json(def.args),
      def.envKey,
      secret,
      json(tools),
      json(trusted),
    ]
    if (!old)
      return run(
        'INSERT INTO mcp_servers(name,kind,address,args,envKey,secret,tools,trusted) VALUES(?,?,?,?,?,?,?,?)',
        ...data,
      ).lastInsertRowid
    transaction(db, () => {
      if (!unchanged) revoke(old.id)
      run(
        'UPDATE mcp_servers SET name=?,kind=?,address=?,args=?,envKey=?,secret=?,tools=?,trusted=? WHERE id=?',
        ...data,
        d.id,
      )
    })
    return d.id
  }
  function registerProject(directory) {
    const dir = fs.realpathSync(directory)
    check(fs.statSync(dir).isDirectory(), '请选择项目文件夹')
    run('INSERT OR IGNORE INTO projects(path) VALUES(?)', dir)
    const id = row('SELECT id FROM projects WHERE path=?', dir).id
    run('INSERT OR IGNORE INTO workspace_projects(project) VALUES(?)', id)
    return id
  }
  const activeProject = () =>
    db.prepare('SELECT project FROM workspace_projects WHERE active=1').get()?.project ?? null
  function projectPath(id) {
    const { path } = row(
      'SELECT p.path FROM projects p JOIN workspace_projects w ON w.project=p.id WHERE p.id=?',
      id,
    )
    check(
      fs.realpathSync(path) === path && fs.statSync(path).isDirectory(),
      '项目目录已变化，请重新导入',
    )
    return path
  }
  function activateProject(id) {
    if (id !== null) projectPath(id)
    transaction(db, () => {
      run('UPDATE workspace_projects SET active=0 WHERE active=1')
      if (id !== null) run('UPDATE workspace_projects SET active=1 WHERE project=?', id)
    })
  }
  function createThread(d, directory) {
    const p = staff(d.employee),
      c = connection(d.connection)
    check(c.enabled && JSON.parse(c.models).includes(d.model), '接口未启用或模型不可用')
    return transaction(db, () => {
      const project = directory ? registerProject(directory) : null
      const id = run(
        'INSERT INTO conversations(employee,project,connection,connection_name,model,effort,title,opened,created) VALUES(?,?,?,?,?,?,?,?,?)',
        p.id,
        project,
        c.id,
        c.name,
        d.model,
        effort(
          c,
          d.model,
          d.effort ??
            (p.connection === c.id && p.model === d.model && p.effort ? p.effort : undefined),
        ),
        field(d.title || '新对话', '标题'),
        Date.now(),
        Date.now(),
      ).lastInsertRowid
      if (d.context?.trim())
        addMessage(id, 'user', '已确认带入的背景资料\n' + field(d.context, '上下文', 60000))
      return id
    })
  }
  const addMessage = (id, role, content, state = 'done') =>
    run(
      'INSERT INTO messages(conversation,role,content,state,created) VALUES(?,?,?,?,?)',
      id,
      role,
      content,
      state,
      Date.now(),
    ).lastInsertRowid
  function remove(type, id) {
    if (type === 'connection') {
      transaction(db, () => {
        connection(id)
        run("UPDATE staff_profiles SET connection=NULL,model='',effort='' WHERE connection=?", id)
        run('DELETE FROM connections WHERE id=?', id)
      })
    } else if (type === 'server')
      transaction(db, () => {
        revoke(id)
        run('DELETE FROM mcp_servers WHERE id=?', id)
      })
    else if (type === 'thread') run('DELETE FROM conversations WHERE id=?', id)
    else throw Error('不支持的操作')
  }
  run(
    "UPDATE messages SET state='interrupted', content=content || '（应用退出，任务已中断）' WHERE state='running'",
  )
  run("UPDATE tool_runs SET state='结果待核实' WHERE state IN ('执行中','待批准')")
  return {
    snapshot,
    saveConnection,
    connection,
    saveStaff,
    staff,
    servers,
    saveServer,
    importProjects: (dirs) => transaction(db, () => [...new Set(dirs.map(registerProject))]),
    activeProject,
    activateProject,
    projectPath,
    createThread,
    thread,
    history,
    messages,
    addMessage,
    remove,
    run,
    all,
    row,
  }
}
module.exports = { repository }
