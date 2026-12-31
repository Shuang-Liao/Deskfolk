const fs = require('node:fs')
const path = require('node:path')
const { execFile, execFileSync } = require('node:child_process')
const { promisify } = require('node:util')
const { createHash, randomUUID } = require('node:crypto')
const { check, field, within } = require('../workspace/common.cjs')
const { cleanEnv } = require('../workspace/mcp.cjs')

async function get(url, signal) {
  const r = await fetch(url, {
    redirect: 'error',
    signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
  })
  check(r.ok, '资源查询失败，请核实来源和网络配额（' + r.status + '）')
  return r.json()
}
function runtime(file) {
  const bin = execFileSync(path.join(process.env.SystemRoot, 'System32', 'where.exe'), [file], {
    cwd: process.env.SystemRoot,
    windowsHide: true,
    encoding: 'utf8',
    timeout: 3000,
  }).split(/\r?\n/)[0]
  check(path.isAbsolute(bin) && !bin.includes('WindowsApps'), '需先安装 ' + file)
  return bin
}
function commands(item, dir) {
  const target = path.join(dir, 'server.exe')
  if (item.kind === 'exe') return { commands: [], start: [target] }
  if (item.kind === 'skill') return { commands: [], start: [] }
  if (item.kind === 'npm') {
    const node = runtime('node.exe')
    const npm = path.join(path.dirname(node), 'node_modules', 'npm', 'bin', 'npm-cli.js')
    check(fs.existsSync(npm), '需要 npm')
    return {
      commands: [
        [
          node,
          npm,
          'install',
          '--prefix',
          dir,
          '--ignore-scripts',
          '--no-fund',
          '--no-audit',
          '--registry=https://registry.npmjs.org',
          item.packageName + '@' + item.version,
        ],
      ],
      start: [node, path.join(dir, 'node_modules', item.packageName, item.entry)],
    }
  }
  const py = runtime('python.exe')
  const python = path.join(dir, 'Scripts', 'python.exe')
  return {
    commands: [
      [py, '-I', '-m', 'venv', dir],
      [
        python,
        '-I',
        '-m',
        'pip',
        '--isolated',
        'install',
        '--no-input',
        '--only-binary=:all:',
        '--index-url',
        'https://pypi.org/simple',
        item.packageName + '==' + item.version,
      ],
    ],
    start: [path.join(dir, 'Scripts', item.bin + '.exe')],
  }
}
async function downloadExe(item, dir, signal) {
  const r = await fetch(item.url, { signal: AbortSignal.any([signal, AbortSignal.timeout(90000)]) })
  const u = new URL(r.url)
  check(
    r.ok &&
      u.protocol === 'https:' &&
      [
        'github.com',
        'release-assets.githubusercontent.com',
        'objects.githubusercontent.com',
      ].includes(u.hostname),
    '发行文件地址无效',
  )
  const chunks = []
  let size = 0
  for await (const part of r.body) {
    size += part.length
    check(size <= item.size, '发行文件大小不符')
    chunks.push(part)
  }
  const bytes = Buffer.concat(chunks)
  check(
    size === item.size &&
      'sha256:' + createHash('sha256').update(bytes).digest('hex') === item.digest,
    '发行文件校验失败',
  )
  fs.writeFileSync(path.join(dir, 'server.exe'), bytes, { flag: 'wx' })
}
function manager({ root, store, skills, signal, read = get }) {
  const folder = path.join(root, 'managed-tools')
  const candidates = new Map()
  const installing = new Set()
  const lookup = (source) => store.all('SELECT * FROM resource_versions WHERE source=?', source)[0]
  const api = 'https://api.github.com'
  async function search(client, q, catalog) {
    const kind = q.kind
    if (!q.repo) {
      const keyword = field(q.query, '通用搜索词', 100)
      const local = (kind === 'skill' ? catalog.skills : catalog.tools).filter((t) =>
        (t.name + ' ' + t.description).toLowerCase().includes(keyword.toLowerCase()),
      )
      const query = keyword + (kind === 'skill' ? ' skill' : ' mcp server') + ' archived:false'
      const result = await read(
        api +
          '/search/repositories?sort=stars&order=desc&per_page=10&q=' +
          encodeURIComponent(query),
        signal,
      )
      return {
        local,
        repositories: result.items.map((r) => ({
          repo: r.full_name,
          stars: r.stargazers_count,
          description: r.description,
          pushed: r.pushed_at,
          license: r.license?.spdx_id,
        })),
      }
    }
    const repo = q.repo
    check(/^[\w-]+\/[\w-][\w.-]*$/.test(repo), '请使用 owner/repo')
    const base = api + '/repos/' + repo
    const details = await read(base, signal)
    check(
      !details.archived && details.full_name.toLowerCase() === repo.toLowerCase(),
      '仓库已归档或迁移',
    )
    const common = {
      kind,
      repo,
      stars: details.stargazers_count,
      license: details.license?.spdx_id || '未知',
    }
    const items = []
    if (kind === 'skill') {
      const commit = await read(base + '/commits/HEAD', signal)
      check(/^[a-f0-9]{40}$/.test(commit.sha), '提交版本无效')
      const tree = await read(base + '/git/trees/' + commit.sha + '?recursive=1', signal)
      check(!tree.truncated, '仓库文件过多')
      for (const e of tree.tree) {
        if (e.type !== 'blob' || !/(^|\/)SKILL\.md$/.test(e.path)) continue
        const selection = path.posix.dirname(e.path)
        items.push({
          ...common,
          selection,
          version: commit.sha,
          source: 'https://github.com/' + repo + '/tree/' + commit.sha + '/' + selection,
        })
        if (items.length >= 100) break
      }
    } else if (kind === 'exe') {
      const release = await read(base + '/releases/latest', signal)
      for (const a of release.assets) {
        if (
          !/\.exe$/i.test(a.name) ||
          !/^(sha256:)[a-f0-9]{64}$/.test(a.digest) ||
          a.size > 150 * 1024 * 1024
        )
          continue
        check(
          a.browser_download_url.startsWith('https://github.com/' + repo + '/releases/download/'),
          '不是指定仓库的发布文件',
        )
        items.push({
          ...common,
          url: a.browser_download_url,
          size: a.size,
          digest: a.digest,
          version: release.tag_name,
          source: a.browser_download_url + '#' + a.digest,
        })
      }
    } else {
      const { packageName, bin } = q
      check(
        typeof packageName === 'string' &&
          /^(?:@[a-z0-9-]+\/)?[a-z0-9][\w.-]{0,100}$/.test(packageName) &&
          typeof bin === 'string' &&
          /^[\w-][\w.-]{0,80}$/.test(bin),
        '需指定包和入口名称',
      )
      const npm = kind === 'npm'
      const info = await read(
        npm
          ? 'https://registry.npmjs.org/' + encodeURIComponent(packageName) + '/latest'
          : 'https://pypi.org/pypi/' + packageName + '/json',
        signal,
      )
      const links = npm ? [info.repository?.url] : Object.values(info.info.project_urls || {})
      const repository = 'https://github.com/' + repo.toLowerCase()
      check(
        links.some((s) => {
          if (typeof s !== 'string') return false
          const url = s
            .toLowerCase()
            .replace(/^git\+/, '')
            .replace(/\/$/, '')
            .replace(/\.git$/, '')
          return (
            url === repository ||
            (url.startsWith(repository + '/tree/') &&
              /^([\w.-]+\/)+[\w.-]+$/.test(url.slice(repository.length + 6)) &&
              !url.split('/').includes('..'))
          )
        }),
        '包与 GitHub 仓库关联不匹配',
      )
      const version = npm ? info.version : info.info.version
      check(/^[0-9][a-zA-Z0-9.+-]*$/.test(version), '不可识别的包版本')
      const entry = npm
        ? typeof info.bin === 'string' && packageName.split('/').at(-1) === bin
          ? info.bin
          : info.bin?.[bin]
        : null
      if (npm)
        check(
          typeof entry === 'string' &&
            /^[\w./-]+$/.test(entry) &&
            !entry.startsWith('/') &&
            !entry.split('/').includes('..'),
          '未找到可信的包入口',
        )
      items.push({
        ...common,
        packageName,
        bin,
        version,
        entry,
        source: kind + ':' + packageName + '@' + version + '#' + bin,
      })
    }
    const choices = items.map((item) => {
      const candidate = randomUUID()
      candidates.set(candidate, { item, client, created: Date.now() })
      if (candidates.size > 512) candidates.delete(candidates.keys().next().value)
      return { candidate, ...item }
    })
    return { choices }
  }
  function describe(client, installs, members) {
    check(installs.length <= 8, '单次最多申请 8 项资源')
    return installs.map((req) => {
      const c = candidates.get(req.candidate)
      check(c?.client === client && Date.now() - c.created < 1800000, '候选资源已过期，请重新查询')
      const item = c.item
      check(
        req.members.every((k) => members.some((m) => m.key === k)),
        '资源分配成员不存在',
      )
      if (item.kind !== 'skill') check(req.tools?.length, '请列出要授权的 MCP 工具名')
      const old = lookup(item.source)
      const dir = old?.directory || path.join(folder, randomUUID())
      const steps = old ? { commands: [], start: [] } : commands(item, dir)
      return {
        ...item,
        ...steps,
        dir,
        members: req.members,
        purpose: req.purpose,
        tools: req.tools || [],
        reuse: !!old,
      }
    })
  }
  async function install(item, abort) {
    abort.throwIfAborted()
    const old = lookup(item.source)
    if (old) {
      if (old.skill)
        check(skills.describe(old.skill).source === item.source, '技能已被替换，请刷新资源')
      if (old.server) {
        const s = check(
          store.servers().find((x) => x.id === old.server),
          '服务已移除',
        )
        const detail = JSON.parse(old.detail)
        check(
          detail.start?.[0] === s.address &&
            JSON.stringify(detail.start.slice(1)) === JSON.stringify(s.args),
          '服务已变更，请重新核对',
        )
      }
      return old
    }
    check(!item.reuse, '已选资源已卸载，请重新提交')
    check(!installing.has(item.source), '正在安装相同资源，请稍后重试')
    installing.add(item.source)
    let skill = null,
      server = null,
      dir = item.dir,
      created = false
    try {
      if (item.kind === 'skill') {
        const result = await skills.install(
          {
            link: 'https://github.com/' + item.repo + '/tree/' + item.version,
            selection: item.selection,
          },
          null,
          { version: item.version, signal: abort },
        )
        dir = result.directory
        skill = result.id
        if (result.existing) return { skill }
      } else {
        check(path.dirname(dir) === folder, '安装目录无效')
        fs.mkdirSync(folder, { recursive: true })
        fs.mkdirSync(dir)
        created = true
        if (item.kind === 'exe') await downloadExe(item, dir, abort)
        for (const [file, ...args] of item.commands) {
          await promisify(execFile)(file, args, {
            cwd: dir,
            windowsHide: true,
            env: cleanEnv(),
            timeout: 120000,
            signal: abort,
          })
        }
        abort.throwIfAborted()
        const [address, ...args] = item.start
        const entry = args[0] || address
        check(
          within(dir, path.relative(dir, entry)) === entry && fs.statSync(entry).isFile(),
          '服务入口不存在',
        )
        server = await store.saveServer(
          { kind: 'stdio', name: item.repo + ' ' + item.version, address, args, trusted: [] },
          async () => !abort.aborted,
          abort,
          item.tools,
        )
      }
      store.run(
        'INSERT INTO resource_versions VALUES(?,?,?,?,?,?,?)',
        item.source,
        item.kind,
        JSON.stringify({ repo: item.repo, version: item.version, start: item.start }),
        skill,
        server,
        dir,
        Date.now(),
      )
      return { skill, server }
    } catch (e) {
      if (
        created &&
        !server &&
        path.dirname(dir) === folder &&
        /^[0-9a-f-]{36}$/.test(path.basename(dir))
      ) {
        try {
          fs.rmSync(within(folder, path.basename(dir)), { recursive: true, force: true })
        } catch {}
      }
      throw e
    } finally {
      installing.delete(item.source)
    }
  }
  async function apply(p, abort) {
    for (const item of p.installs) {
      const installed = await install(item, abort)
      abort.throwIfAborted()
      for (const m of p.members.filter((m) => item.members.includes(m.key))) {
        if (installed.skill) {
          const skill = skills.describe(installed.skill)
          if (!m.skills.includes(skill.id)) {
            m.skills.push(skill.id)
            m.skillNames.push(skill.name)
          }
        } else {
          const s = check(
            store.servers().find((s) => s.id === installed.server),
            '服务已移除',
          )
          for (const key of item.tools) {
            check(
              s.tools.some((t) => t.name === key),
              '服务没有所需工具 ' + key,
            )
            const ref = s.id + ':' + key
            if (!m.tools.includes(ref)) {
              m.tools.push(ref)
              m.toolNames.push(s.name + ' / ' + key)
            }
          }
        }
      }
    }
  }
  function inventory() {
    const plans = store
      .all("SELECT plan FROM team_tasks WHERE state!='closed'")
      .map((t) => JSON.parse(t.plan))
    const staff = store.all('SELECT skills,grants FROM staff_profiles')
    return store.all('SELECT * FROM resource_versions ORDER BY installed DESC').map((r) => {
      const uses = (skills, tools) =>
        r.skill ? skills.includes(r.skill) : tools.some((k) => k.startsWith(r.server + ':'))
      const busy =
        plans.some(
          (p) =>
            p.installs?.some((x) => x.source === r.source) ||
            p.members.some((m) => uses(m.skills, m.tools)),
        ) ||
        staff.some((s) => uses(JSON.parse(s.skills), JSON.parse(s.grants))) ||
        !!(r.skill && store.all('SELECT 1 FROM skill_copies WHERE skill=?', r.skill).length)
      return {
        source: r.source,
        kind: r.kind,
        installed: r.installed,
        busy,
        ...JSON.parse(r.detail),
      }
    })
  }
  function remove(source) {
    const entry = check(lookup(source), '资源已移除')
    check(!inventory().find((m) => m.source === source).busy, '请先解除员工分配并完成相关任务')
    const base = entry.skill ? path.join(root, 'workspace-skills') : folder
    const leaf = path.basename(entry.directory)
    check(
      path.dirname(entry.directory) === base &&
        (entry.skill ? /^import-[a-z0-9]{6}$/i : /^[a-f0-9-]{36}$/).test(leaf),
      '仅允许清理 Studio 管理的资源',
    )
    check(fs.realpathSync(base) === base && within(base, leaf) === entry.directory, '目录已变化')
    if (entry.skill) {
      const s = skills.describe(entry.skill)
      check(s.directory === entry.directory && s.source === source, '技能已被手动替换')
    }
    fs.rmSync(entry.directory, { force: true, recursive: true })
    if (entry.skill) store.run('DELETE FROM skills WHERE id=?', entry.skill)
    else store.remove('server', entry.server)
  }
  return { search, describe, apply, inventory, remove }
}
module.exports = { manager }
