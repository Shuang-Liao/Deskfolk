import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, rmSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'node:http'
import { _electron as electron } from 'playwright-core'

test(
  'desktop starts empty, creates real desks, chats and restores',
  { timeout: 320000 },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'deskfolk-ui-'))
    mkdirSync(join(dir, '.cc-switch'))
    const source = new DatabaseSync(join(dir, '.cc-switch', 'cc-switch.db'))
    source.exec('CREATE TABLE providers(id,app_type,name,settings_config,meta,category)')
    const add = source.prepare('INSERT INTO providers VALUES(?,?,?,?,?,?)')
    add.run(
      1,
      'codex',
      '示例兼容接口',
      JSON.stringify({
        config:
          'model="example"\nmodel_provider="fixture"\n[model_providers.fixture]\nbase_url="https://example.invalid/v1"\nwire_api="responses"',
        auth: { OPENAI_API_KEY: 'fixture-secret' },
      }),
      '{}',
      null,
    )
    add.run(
      2,
      'codex',
      '示例本机登录',
      JSON.stringify({ modelCatalog: { models: [{ slug: 'fixture-codex' }] } }),
      '{}',
      'official',
    )
    add.run(3, 'claude', 'Claude Code', '{}', '{}', 'official')
    add.run(4, 'gemini', 'Gemini CLI', '{}', '{}', 'official')
    source.exec(
      'ALTER TABLE providers ADD COLUMN is_current INTEGER DEFAULT 0; UPDATE providers SET is_current=1 WHERE id=2',
    )
    source.close()
    let n = 0
    let replyGate = null
    const api = createServer(async (req, res) => {
      if (req.url === '/v1/models') {
        assert.equal(req.headers.authorization, 'Bearer example-key')
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            data: [
              { id: 'example-flash', effort: { supported_levels: ['low', 'high'] } },
              { id: 'example-pro' },
              { id: 'example-lite' },
            ],
          }),
        )
        return
      }
      if (req.url === '/mcp') {
        let raw = ''
        for await (const chunk of req) raw += chunk
        const { id, method, params } = JSON.parse(raw)
        const tools = [
          ['list_issues', '查看事项'],
          ['create_issue', '新建事项'],
          ['review_pull_request', '审查代码'],
          ['get_file', '读取文件'],
        ].map(([name, description]) => ({ name, description, inputSchema: { type: 'object' } }))
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            jsonrpc: '2.0',
            id,
            result:
              method === 'initialize' ? { protocolVersion: params.protocolVersion } : { tools },
          }),
        )
        return
      }
      req.resume()
      if (replyGate) await replyGate
      res.writeHead(200, { 'Content-Type': 'text/event-stream' })
      res.end(
        'data: ' +
          JSON.stringify({
            choices: [
              {
                delta: {
                  content:
                    ++n === 1
                      ? '收到设备需求'
                      : '**收到设备需求**\\n\\n~~~js\\nconst count = 3\\n~~~'.replaceAll(
                          '\\n',
                          '\n',
                        ),
                },
                finish_reason: 'stop',
              },
            ],
            usage: { prompt_tokens: 40, completion_tokens: 12, total_tokens: 52 },
          }) +
          '\n\ndata: [DONE]\n\n',
      )
    })
    await new Promise((r) => api.listen(0, '127.0.0.1', r))
    let app, page
    const errors = []
    t.after(async () => {
      api.close()
      await app?.close()
      rmSync(dir, { recursive: true, force: true, maxRetries: 5 })
    })
    async function launch() {
      app = await electron.launch({
        args: ['--user-data-dir=' + dir, '.', '--deskfolk-dev', '--deskfolk-test-hidden'],
        env: { ...process.env, DESKFOLK_TEST_CC_DIR: join(dir, '.cc-switch') },
        timeout: 45000,
      })
      page = await app.firstWindow({ timeout: 35000 })
      page.setDefaultTimeout(30000)
      page.on('pageerror', (e) => {
        errors.push(e.message)
        console.log(e.message)
      })
      page.on('console', (m) => {
        if (m.type() === 'error') console.log(m.text().slice(0, 340))
      })
      await page.locator('.ws-office').waitFor()
    }
    const btn = (name) => page.getByRole('button', { name, exact: true }).first()
    const shot = async (name) => {
      if (process.env.DESKFOLK_SCREENSHOTS)
        await page.screenshot({ path: join(tmpdir(), 'deskfolk-' + name + '.png') })
    }
    await launch()
    await page.locator('.ws-welcome').waitFor()
    assert.equal(await page.locator('.ws-label:not(.place)').count(), 0)
    await shot('empty')
    for (const width of [1024, 1504]) {
      await app.evaluate(
        ({ BrowserWindow }, width) => BrowserWindow.getAllWindows()[0].setContentSize(width, 740),
        width,
      )
      await page.waitForFunction((w) => Math.abs(window.innerWidth - w) < 3, width)
      assert.ok(
        await page.evaluate(() => {
          const button = document.querySelector('.ws-top .ws-primary').getBoundingClientRect()
          const office = document.querySelector('.ws-office').getBoundingClientRect()
          return (
            button.width < 180 &&
            button.right <= innerWidth &&
            office.left === 0 &&
            office.width === innerWidth &&
            document.documentElement.scrollWidth === innerWidth
          )
        }),
      )
    }
    await btn('添加第一位员工').click()
    await page.getByLabel('创建方式').selectOption({ label: '产品经理模板' })
    const name = page.getByLabel('姓名', { exact: true })
    await btn('随机姓名').click()
    const firstName = await name.inputValue()
    assert.match(firstName, /^[\u4e00-\u9fff]{2,3}$/)
    await btn('随机姓名').click()
    assert.notEqual(await name.inputValue(), firstName)
    assert.equal(await page.getByLabel('岗位', { exact: true }).inputValue(), '产品经理')
    await name.fill('无接口草稿')
    assert.equal(await btn('保存并入职').isEnabled(), true)
    await shot('independent')
    await btn('AI 接口').click()
    await btn('手动新增').click()
    await page.getByRole('dialog', { name: '手动新增 AI 接口' }).waitFor()
    assert.equal(await btn('从 CC Switch 导入').count(), 0)
    await page.getByLabel('填完自动获取').check()
    await page.getByLabel('Base URL').fill('http://127.0.0.1:' + api.address().port + '/v1')
    await page.getByLabel(/API Key/).fill('example-key')
    await page.getByLabel(/API Key/).blur()
    await page.getByRole('checkbox', { name: 'example-flash' }).check()
    await page.getByLabel('example-flash 默认推理档位').selectOption('low')
    await page.getByPlaceholder('搜索模型 ID').fill('pro')
    assert.equal(await page.locator('.model-row').count(), 1)
    await btn('全选当前').click()
    await page.getByPlaceholder('搜索模型 ID').fill('')
    assert.equal(await page.locator('.model-row input:checked').count(), 2)
    await page.getByPlaceholder('搜索模型 ID').blur()
    await shot('manual')
    await btn('保存接口').click()
    await btn('测试连接').click()
    await page.getByText('模型回复正常').waitFor()
    await btn('编辑').click()
    await btn('获取模型').click()
    await page.getByRole('checkbox', { name: 'example-lite' }).waitFor()
    assert.equal(await page.locator('.model-row input:checked').count(), 2)
    assert.equal(await page.getByLabel('example-flash 默认推理档位').inputValue(), 'low')
    await btn('取消').click()
    n = 0
    assert.equal(
      await page.evaluate(
        async () => (await window.studio.workspace.call('snapshot', {})).value.staff.length,
      ),
      0,
    )
    await btn('添加员工').click()
    await page.getByLabel('创建方式').selectOption({ label: '产品经理模板' })
    await page.getByLabel('姓名').fill('苏晴')
    await shot('form')
    const tab = (label) => page.getByRole('tab', { name: label }).click()
    await tab('提示词')
    assert.match(await page.getByLabel('专属提示词').inputValue(), /产品经理/)
    await page.getByLabel('专属提示词').fill('定制提示词')
    await tab('Skill')
    await page.getByText('create-prd', { exact: false }).first().click()
    await shot('skill')
    assert.equal(await page.locator('.assignment').count(), 3)
    assert.equal(await page.locator('.assignment[open]').count(), 1)
    assert.ok(
      await page
        .locator('.employee-actions')
        .evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight + 1),
    )
    const filter = page.getByLabel('筛选分类')
    const only = page.getByLabel('只看已选')
    await filter.selectOption('产品管理')
    assert.equal(await page.locator('.option').count(), 2)
    await only.check()
    assert.equal(await page.locator('.option').count(), 1)
    await filter.selectOption('设计与前端')
    await btn('清除筛选').click()
    assert.equal(await page.locator('.option').count(), 4)
    await tab('MCP')
    await page.getByText('还没有 MCP 服务').waitFor()
    await tab('基础信息')
    assert.equal(await page.getByLabel('姓名').inputValue(), '苏晴')
    await btn('保存并入职').click()
    await btn('编辑').waitFor()
    await btn('技能中心').click()
    await page
      .locator('.ws-entry')
      .filter({ hasText: 'frontend-design' })
      .getByRole('button')
      .click()
    await page.getByLabel('技能分类').fill('界面设计')
    await btn('保存分类').click()
    await page.getByText('已更新分类').waitFor()
    await btn('MCP 服务').click()
    await btn('添加MCP 服务').click()
    await page.getByLabel('名称', { exact: true }).fill('GitHub')
    await page.getByLabel('MCP 服务地址').fill('http://127.0.0.1:' + api.address().port + '/mcp')
    await btn('连接并同步工具').click()
    await page.locator('summary').filter({ hasText: '研发协作' }).waitFor()
    await btn('编辑').click()
    await page.getByLabel('服务分类').fill('团队研发')
    await btn('保存分类').click()
    await page.getByText('已更新分类').waitFor()
    // Two servers can expose tools with the same name. Their grants must stay independent.
    await btn('取消').click()
    await btn('添加MCP 服务').click()
    await page.getByLabel('名称', { exact: true }).fill('GitLab')
    await page.getByLabel('MCP 服务地址').fill('http://127.0.0.1:' + api.address().port + '/mcp')
    await btn('连接并同步工具').click()
    await page.getByText('GitLab', { exact: true }).waitFor()
    await page
      .locator('.ws-top')
      .getByRole('button', { name: /员工名册/ })
      .click()
    await btn('编辑').click()
    await tab('提示词')
    assert.equal(await page.getByLabel('专属提示词').inputValue(), '定制提示词')
    await tab('Skill')
    assert.equal(await page.locator('.option input:checked').count(), 1)
    await filter.selectOption('界面设计')
    assert.equal(await page.locator('.option').count(), 1)
    await tab('MCP')
    await page.locator('optgroup[label="团队研发"]').waitFor({ state: 'attached' })
    const service = page.getByLabel('筛选服务')
    await service.selectOption({ label: 'GitHub (4)' })
    await page.locator('.option').filter({ hasText: 'list_issues' }).click()
    await shot('mcp')
    await filter.selectOption('任务与问题')
    assert.equal(await page.locator('.option').count(), 2)
    await only.check()
    assert.equal(await page.locator('.option').count(), 1)
    await service.selectOption({ label: 'GitLab (4)' })
    assert.equal(await page.locator('.option').count(), 0)
    await service.selectOption({ label: 'GitHub (4)' })
    assert.equal(await page.locator('.option input:checked').count(), 1)
    await only.uncheck()
    await filter.selectOption('')
    await page.getByPlaceholder('搜索工具、服务或分类').fill('代码审查')
    assert.equal(await page.locator('.option').count(), 1)
    await btn('保存修改').click()
    const paths = ['Alpha', 'Beta'].map((name) => join(dir, name))
    paths.forEach((folder) => mkdirSync(folder))
    await app.evaluate(({ dialog }, filePaths) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths })
    }, paths)
    await btn('项目管理').click()
    await btn('导入项目').click()
    await btn('激活').click()
    await page.getByText('已激活', { exact: true }).waitFor()
    await shot('projects')
    await page.getByTitle('关闭').click()
    await page.locator('.pin:not(.place)').first().click()
    await page.locator('.bond').waitFor()
    assert.equal(await page.locator('.ws-panel').count(), 0)
    const draft = page.getByLabel('消息', { exact: true })
    await draft.fill('请保留我的问题')
    await btn('配置 AI').click()
    await page.getByLabel(/^默认接口/).selectOption({ label: 'DeepSeek' })
    await page.getByLabel('员工默认推理档位').selectOption('high')
    await btn('保存修改').click()
    await page.locator('.bond').waitFor()
    assert.equal(await draft.inputValue(), '请保留我的问题')
    assert.equal(await page.locator('.ws-panel').count(), 0)
    const theme = page.getByRole('combobox', { name: '主题', exact: true })
    const project = page.getByLabel('本次对话项目')
    assert.match(await project.locator('option:checked').innerText(), /全局.*Alpha/)
    await project.selectOption({ label: '临时 · Beta' })
    assert.equal(await draft.inputValue(), '')
    await draft.fill('B 草稿')
    const colors = []
    for (const choice of ['studio', 'town', 'town:harbor', 'studio']) {
      await theme.selectOption(choice)
      assert.equal(await draft.inputValue(), 'B 草稿')
      colors.push(
        await page.evaluate(() =>
          ['.ws-chat', '.ws-chat .ws-primary', '.ws-chat textarea'].map(
            (selector) => getComputedStyle(document.querySelector(selector)).backgroundColor,
          ),
        ),
      )
    }
    assert.deepEqual(colors[0], colors[3])
    for (const i of colors[0].keys()) assert.equal(new Set(colors.map((row) => row[i])).size, 3)
    await btn('恢复全局').click()
    assert.equal(await draft.inputValue(), '请保留我的问题')
    await draft.fill('帮我梳理设备需求')
    for (const choice of ['town', 'studio']) {
      await theme.selectOption(choice)
      assert.equal(await draft.inputValue(), '帮我梳理设备需求')
      assert.equal(await page.locator('.pin:not(.place)').count(), 1)
    }
    // Switch while the model response is pending and verify the same turn completes once.
    const pending = Promise.withResolvers()
    replyGate = pending.promise
    try {
      await btn('发送').click()
      await btn('停止').waitFor()
      await project.selectOption({ label: '临时 · Beta' })
      assert.equal(await draft.inputValue(), 'B 草稿')
      assert.equal(await btn('停止').count(), 0)
      await btn('恢复全局').click()
      await btn('停止').waitFor()
      for (const choice of ['town', 'studio']) {
        await theme.selectOption(choice)
        await btn('停止').waitFor()
        assert.match(await page.locator('.pin:not(.place)').getAttribute('title'), /工作中/)
      }
    } finally {
      replyGate = null
      pending.resolve()
    }
    await page.getByText('收到设备需求').waitFor()
    assert.equal(n, 1)
    await page.getByText('52 tokens').waitFor()
    await btn('重新生成').click()
    await page.locator('.message-body pre .hljs-keyword').waitFor()
    assert.equal(await page.locator('.ws-bubble.user').count(), 1)
    await btn('会话').click()
    assert.equal(await page.getByLabel('会话推理档位', { exact: true }).inputValue(), 'high')
    await page.getByLabel('会话推理档位', { exact: true }).selectOption('low')
    await btn('会话').click()
    await shot('chat')
    await project.selectOption({ label: '临时 · Beta' })
    await btn('发送').click()
    await page.locator('.message-body pre .hljs-keyword').waitFor()
    assert.equal(await page.locator('.ws-bubble.user').innerText(), 'B 草稿')
    await page.getByTitle('关闭').click()
    await page.locator('.ws-label:not(.place)').waitFor()
    await shot('one')
    const res = await page.evaluate(async () => {
      const call = async (op, data) => {
        const r = await window.studio.workspace.call(op, data)
        if (r.error) throw Error(r.error)
        return r.value
      }
      const {
        staff: [p],
      } = await call('snapshot')
      for (let i = 1; i < 13; i++)
        await call('saveStaff', { ...p, id: 0, style: i % 12, name: '同事' + (i + 1) })
      return (await call('snapshot')).staff.length
    })
    assert.equal(res, 13)
    await app.close()
    await launch()
    await page.locator('.ws-label:not(.place)').nth(12).waitFor()
    assert.equal(await page.locator('.ws-label:not(.place)').count(), 13)
    await shot('thirteen')
    const snapshot = await page.evaluate(
      async () => (await window.studio.workspace.call('snapshot', {})).value,
    )
    assert.equal(snapshot.projects.length, 2)
    assert.equal(snapshot.activeProject, snapshot.projects[0].id)
    assert.equal(snapshot.threads.length, 2)
    assert.equal(snapshot.threads.find((t) => t.project === snapshot.activeProject).effort, 'low')
    assert.deepEqual(snapshot.connections[0].models, ['example-flash', 'example-pro'])
    assert.equal(snapshot.staff[0].connection, snapshot.connections[0].id)
    assert.equal(snapshot.staff[0].model, 'example-flash')
    assert.equal(snapshot.threads[0].connection, snapshot.connections[0].id)
    assert.equal(snapshot.servers[0].category, '团队研发')
    assert.equal(snapshot.skills.find((s) => s.name === 'frontend-design').category, '界面设计')
    assert.deepEqual(snapshot.staff[0].grants, [snapshot.servers[0].id + ':list_issues'])
    await page.locator('.ws-label:not(.place)').first().click()
    await page.locator('.message-body pre .hljs-keyword').waitFor()
    assert.equal(await page.getByLabel('本次对话项目').inputValue(), 'global')
    assert.equal(await page.locator('.ws-bubble.user').innerText(), '帮我梳理设备需求')
    await btn('AI 接口').click()
    await btn('从 CC Switch 导入').click()
    await page.locator('.cc-apps .chosen').filter({ hasText: 'Codex' }).waitFor()
    await page.locator('.cc-results article').first().filter({ hasText: '使用中' }).waitFor()
    await page.getByText('示例兼容接口', { exact: true }).click()
    await page.getByText('示例本机登录', { exact: true }).click()
    await page.locator('.cc-apps button').filter({ hasText: 'Claude Code' }).click()
    assert.equal(await page.locator('.cc-results input[type=checkbox]').isDisabled(), true)
    await page.locator('.cc-apps button').filter({ hasText: 'Codex' }).click()
    assert.equal(await page.locator('.cc-results input:checked').count(), 2)
    await page.getByRole('dialog', { name: '从 CC Switch 导入' }).waitFor()
    assert.equal(await btn('手动新增').count(), 0)
    assert.equal(await page.locator('.method-switch, .api-layout').count(), 0)
    await shot('cc-import')
    await btn('导入所选接口').click()
    await page.getByText('已导入 2 个接口', { exact: false }).waitFor()
    const saved = await page.evaluate(
      async () => (await window.studio.workspace.call('snapshot', {})).value.connections,
    )
    assert.equal(saved.length, 3)
    const groups = page.getByRole('navigation', { name: '接口分类' })
    await groups.getByRole('button', { name: /Codex/ }).click()
    assert.equal(await page.locator('.connection-browser .ws-entry').count(), 2)
    const local = page.locator('.ws-entry').filter({ hasText: '示例本机登录' })
    await local.locator('.model-test').selectOption('fixture-codex')
    assert.equal(await local.locator('.model-test').inputValue(), 'fixture-codex')
    await shot('connections')
    await groups.getByRole('button', { name: /DeepSeek/ }).click()
    assert.equal(await page.locator('.connection-browser .ws-entry').count(), 1)
    await groups.getByRole('button', { name: /全部接口/ }).click()
    await page.getByLabel('查找接口').fill('fixture-codex')
    assert.equal(await page.locator('.connection-browser .ws-entry').count(), 1)
    await btn('手动新增').click()
    await btn('自定义').click()
    await page.getByTitle('关闭').click()
    await page.getByRole('dialog', { name: 'AI 接口', exact: true }).waitFor()
    await btn('从 CC Switch 导入').click()
    await btn('返回').click()
    await groups.waitFor()
    assert.equal(saved.find((c) => c.kind === 'responses').hasSecret, true)
    assert(!JSON.stringify(saved).includes('fixture-secret'))
    assert.deepEqual(errors, [])
  },
)
