const fs = require('node:fs')
const path = require('node:path')
const { randomUUID, createHash } = require('node:crypto')
const { check, field, within, safeFile, bounded } = require('./common.cjs')
const curated = {
  'create-prd': '编写产品需求文档',
  'prioritization-frameworks': '需求优先级评估',
  'frontend-design': '前端界面设计',
  'test-scenarios': '编写测试场景',
}
function metadata(markdown) {
  const head = check(
    markdown
      .replace(/^\uFEFF/, '')
      .replaceAll('\r', '')
      .match(/^---\n([\s\S]*?)\n---(?:\n|$)/),
    '缺少 SKILL.md 文件头',
  )[1]
  function read(key) {
    const lines = head.split('\n'),
      i = lines.findIndex((l) => l.startsWith(key + ':'))
    check(i >= 0, '缺少 ' + key)
    let value = lines[i].slice(key.length + 1).trim()
    if (/^[>|][-+]?/.test(value)) {
      value = ''
      for (let n = i + 1; n < lines.length && /^\s/.test(lines[n]); n++)
        value += ' ' + lines[n].trim()
    }
    return value.trim().replace(/^(['"])(.*)\1$/, '$2')
  }
  const name = read('name')
  check(
    /^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) && name.length <= 64,
    '技能名称应由小写字母、数字或连字符组成',
  )
  return { name, description: field(read('description'), '技能描述', 2048) }
}
function files(root, sub = '', result = []) {
  for (const entry of fs.readdirSync(within(root, sub), { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue
    check(!entry.isSymbolicLink(), '不能导入链接')
    const name = sub + entry.name
    if (entry.isDirectory()) {
      check(name.split('/').length < 12, '目录过深')
      files(root, name + '/', result)
    } else {
      check(entry.isFile() && result.length < 128, '只允许最多 128 个普通文件')
      result.push(name)
    }
  }
  return result
}
function copy(root, to) {
  let total = 0
  const digest = createHash('sha256')
  for (const rel of files(root).sort()) {
    const bytes = safeFile(within(root, rel), 2 ** 20)
    check((total += bytes.length) <= 8 * 2 ** 20, '技能目录不能超过 8 MB')
    const target = within(to, rel)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, bytes, { flag: 'wx' })
    digest.update(rel).update(bytes)
  }
  return digest.digest('hex')
}
async function github(link, to, selection) {
  const u = new URL(field(link, 'GitHub 地址', 2048))
  const [owner, repo, kind, branch, ...rest] = u.pathname
    .split('/')
    .filter(Boolean)
    .map(decodeURIComponent)
  check(
    u.origin === 'https://github.com' &&
      [owner, repo].every((p) => p && /^[\w.-]+$/.test(p)) &&
      (!kind || ['blob', 'tree'].includes(kind)),
    '请使用 GitHub 仓库或技能目录链接',
  )
  const base = 'https://api.github.com/repos/' + owner + '/' + repo
  async function json(s) {
    const res = await fetch(base + s, { redirect: 'error', signal: AbortSignal.timeout(20000) })
    check(res.ok, 'GitHub 访问失败，请检查地址和访问频率（' + res.status + '）')
    return res.json()
  }
  const version = (await json('/commits/' + encodeURIComponent(branch || 'HEAD'))).sha
  const { tree, truncated } = await json('/git/trees/' + version + '?recursive=1')
  check(!truncated, '仓库过大，请改用本地目录')
  const prefix = rest.join('/').replace(/(^|\/)SKILL\.md$/, '')
  const choices = tree
    .filter(
      (e) =>
        e.type === 'blob' &&
        /(^|\/)SKILL\.md$/.test(e.path) &&
        (!prefix || e.path.startsWith(prefix + '/')),
    )
    .map((e) => path.posix.dirname(e.path))
  check(choices.length, '目录下未找到 SKILL.md')
  if (!selection && choices.length > 1) return { choices }
  const selected = selection || choices[0]
  check(choices.includes(selected), '请重新选择技能目录')
  const start = selected === '.' ? '' : selected + '/'
  const items = tree.filter((e) => e.type !== 'tree' && e.path.startsWith(start))
  const license = tree.find((e) => /^licen[sc]e(\.(md|txt))?$/i.test(e.path))
  if (license && !items.some((e) => /^licen[sc]e(\.(md|txt))?$/i.test(e.path.slice(start.length))))
    items.push(license)
  check(items.length <= 128 && items.reduce((a, i) => a + i.size, 0) <= 8 * 2 ** 20, '技能目录过大')
  for (const e of items) {
    check(
      ['100644', '100755'].includes(e.mode) && e.size <= 2 ** 20,
      '不支持链接、子模块或超过 1 MB 的文件',
    )
    const target = within(to, e === license ? e.path : e.path.slice(start.length))
    const res = await fetch(
      'https://raw.githubusercontent.com/' +
        owner +
        '/' +
        repo +
        '/' +
        version +
        '/' +
        e.path.split('/').map(encodeURIComponent).join('/'),
      { signal: AbortSignal.timeout(20000), redirect: 'error' },
    )
    check(res.ok, 'GitHub 文件读取失败')
    const bytes = Buffer.from(await res.arrayBuffer())
    check(bytes.length === e.size, '下载文件不完整')
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, bytes, { flag: 'wx' })
  }
  return {
    source: u.origin + '/' + owner + '/' + repo + '/tree/' + version + '/' + selected,
    version,
  }
}
function dependencies(files, body) {
  const warnings = []
  const runtimes = new Set()
  for (const f of files) {
    if (/^scripts\/.*\.py$/.test(f)) runtimes.add('Python')
    if (/^scripts\/.*\.(?:c|m)?js$/.test(f)) runtimes.add('Node.js')
    if (/(^|\/)(requirements[^/]*\.txt|package\.json|pyproject\.toml)$/.test(f))
      warnings.push('需检查依赖清单 ' + f + '，不会自动安装')
  }
  for (const [, link] of body.matchAll(
    /\]\(<?((?:\.\/)?(?:references|scripts|assets|templates)\/[^#)\s>]+)/g,
  )) {
    const rel = link.replace(/^\.\//, '')
    if (!files.includes(rel)) warnings.push('缺少引用文件 ' + bounded(rel, 120))
  }
  return [
    ...new Set([...runtimes].map((r) => '脚本需要 ' + r + ' 与 Codex MXC').concat(warnings)),
  ].slice(0, 30)
}
function library(db, dataDir) {
  const dir = path.join(dataDir, 'workspace-skills')
  fs.mkdirSync(dir, { recursive: true })
  const add = db.prepare(
    'INSERT INTO skills(name,description,source,version,directory) VALUES(?,?,?,?,?)',
  )
  const lookup = (name) => db.prepare('SELECT * FROM skills WHERE name=?').get(name)
  for (const [name, label] of Object.entries(curated)) {
    const ui = name === 'frontend-design'
    const version = ui
      ? '719bc4d770751e89b8937629f83a2f87bcdef070'
      : '9af7bfd0bc47fdad43c2eaa7a43cd13918e7aaef'
    const source =
      'https://github.com/' +
      (ui ? 'anthropics/skills' : 'phuryn/pm-skills') +
      '/tree/' +
      version +
      (ui ? '/skills/' : '/pm-execution/skills/') +
      name
    const location = path.join(__dirname, 'catalog', name)
    const row = lookup(name)
    if (!row) add.run(name, label, source, version, location)
    else if (row.source === source && row.directory !== location)
      db.prepare('UPDATE skills SET directory=? WHERE id=?').run(location, row.id)
  }
  function describe(id, employee) {
    const row = check(db.prepare('SELECT * FROM skills WHERE id=?').get(id), '找不到技能')
    const own =
      employee &&
      db
        .prepare('SELECT directory,version FROM skill_copies WHERE employee=? AND skill=?')
        .get(employee, id)
    const current = own ? { ...row, ...own } : row
    return { ...current, own: !!own, files: files(current.directory) }
  }
  function get(id, employee) {
    const info = describe(id, employee)
    const body = safeFile(within(info.directory, 'SKILL.md')).toString('utf8')
    return { ...info, body, dependencies: dependencies(info.files, body) }
  }
  async function install(req, confirm, pinned) {
    const to = fs.mkdtempSync(path.join(dir, 'import-'))
    let saved = false
    try {
      const info = req.link
        ? await github(req.link, to, req.selection)
        : { source: '本地目录', version: copy(req.directory, to) }
      if (info.choices) return info
      const body = safeFile(within(to, 'SKILL.md')).toString('utf8')
      const { name, description } = metadata(body),
        old = lookup(name)
      if (pinned) {
        pinned.signal.throwIfAborted()
        check(info.version === pinned.version, '技能版本已变化')
        if (old?.source === info.source)
          return { name, id: old.id, directory: old.directory, existing: true }
        // New pins for the same upstream skill must not mutate existing staff grants.
        const unpin = (source) => source.replace(/\/tree\/[0-9a-f]{40}\//, '/tree/')
        check(
          !old || unpin(old.source) === unpin(info.source),
          '同名技能来源不一致，请在技能中心核对',
        )
        const alias = old ? name + '-' + info.version.slice(0, 8) : name
        check(!lookup(alias), '同名版本已存在，请核对来源')
        const warnings = dependencies(files(to), body)
        check(
          !warnings.some((w) => w.startsWith('需检查') || w.startsWith('缺少')),
          '技能依赖需人工核对：' + warnings.join('、'),
        )
        const id = add.run(alias, description, info.source, info.version, to).lastInsertRowid
        saved = true
        return { name: alias, id, directory: to }
      }
      const accepted = await confirm(
        old ? '更新公共技能 ' + name + '？使用公共版的员工将同步更新。' : '导入 ' + name + '？',
        info.source +
          '\n' +
          description +
          '\n\n' +
          [...dependencies(files(to), body), ...files(to)].join('\n') +
          '\n\n导入不执行任何脚本。',
      )
      if (!accepted) return { cancelled: true }
      if (old)
        db.prepare('UPDATE skills SET description=?,source=?,version=?,directory=? WHERE id=?').run(
          description,
          info.source,
          info.version,
          to,
          old.id,
        )
      else add.run(name, description, info.source, info.version, to)
      saved = true
      return { name }
    } finally {
      if (!saved) fs.rmSync(to, { recursive: true, force: true })
    }
  }
  function customize({ employee, id, body, reset }) {
    const current = get(id, employee)
    if (reset) {
      db.prepare('DELETE FROM skill_copies WHERE employee=? AND skill=?').run(employee, id)
      return
    }
    check(
      metadata(field(body, '技能内容', 200000)).name === metadata(current.body).name,
      '请保留原技能名称',
    )
    const to = path.join(dir, randomUUID())
    fs.mkdirSync(to)
    try {
      copy(current.directory, to)
      fs.writeFileSync(path.join(to, 'SKILL.md'), body)
      db.prepare(
        'INSERT OR REPLACE INTO skill_copies(employee,skill,directory,version) VALUES(?,?,?,?)',
      ).run(employee, id, to, current.version)
    } catch (e) {
      fs.rmSync(to, { recursive: true, force: true })
      throw e
    }
  }
  return { install, get, describe, customize }
}
module.exports = { library, metadata, files }
