import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { _electron as electron } from 'playwright-core'

test(
  'pair, use Electron stdio, approve in Studio and review after a reconnect',
  { timeout: 120000 },
  async (t) => {
    const root = mkdtempSync(join(tmpdir(), 'studio-mcp-ui-'))
    let toolCalls = 0
    let modelTurns = 0
    const api = createServer(async (req, res) => {
      let body = ''
      for await (const bytes of req) body += bytes
      const data = body ? JSON.parse(body) : {}
      if (req.url === '/mcp') {
        let result = {}
        if (data.method === 'initialize') result.protocolVersion = '2025-06-18'
        if (data.method === 'tools/list')
          result.tools = [
            ['get_current_time', 'Get current time in a specific timezone'],
            ['convert_time', 'Convert time between timezones'],
            [
              'get_time_ago',
              'Get the time a given number of days, hours, minutes and seconds ago in a specific timezone',
            ],
          ].map(([name, description]) => ({ name, description, inputSchema: { type: 'object' } }))
        if (data.method === 'tools/call') {
          toolCalls++
          result.content = [{ type: 'text', text: '09:00' }]
        }
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ id: data.id, jsonrpc: '2.0', result }))
        return
      }
      res.writeHead(200, { 'Content-Type': 'text/event-stream' })
      const name = data.tools?.find((t) => t.function.name.startsWith('mcp_'))?.function.name
      if (name && ++modelTurns <= 2) {
        const delta = {
          tool_calls: [{ index: 0, id: 'run' + modelTurns, function: { name, arguments: '{}' } }],
        }
        res.end(
          'data: ' +
            JSON.stringify({ choices: [{ delta, finish_reason: 'tool_calls' }] }) +
            '\n\ndata: [DONE]\n\n',
        )
        return
      }
      res.end(
        'data: ' +
          JSON.stringify({
            choices: [{ delta: { content: '测试结果已交付' }, finish_reason: 'stop' }],
          }) +
          '\n\ndata: [DONE]\n\n',
      )
    })
    api.listen(0, '127.0.0.1')
    await once(api, 'listening')
    let app
    t.after(async () => {
      api.close()
      await app?.close()
      rmSync(root, { recursive: true, force: true, maxRetries: 5 })
    })
    const executablePath = process.env.STUDIO_TEST_EXE
    app = await electron.launch({
      executablePath,
      args: [
        '--user-data-dir=' + root,
        ...(executablePath
          ? ['--studio-mcp-background']
          : ['.', '--deskfolk-dev', '--deskfolk-test-hidden']),
      ],
      timeout: 30000,
    })
    const page = await app.firstWindow()
    page.setDefaultTimeout(18000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    const button = (name) => page.getByRole('button', { name, exact: true }).first()
    await button('团队任务').waitFor()
    const saved = await page.evaluate(
      (url) =>
        window.studio.workspace.call('saveConnection', {
          kind: 'chat',
          name: 'demo',
          url,
          models: ['model-1'],
        }),
      'http://127.0.0.1:' + api.address().port + '/v1',
    )
    assert.ok(saved.value)
    const server = await page.evaluate(
      (address) =>
        window.studio.workspace.call('saveServer', {
          name: 'modelcontextprotocol/servers 2026.12.25',
          address,
          kind: 'http',
          trusted: [],
        }),
      'http://127.0.0.1:' + api.address().port + '/mcp',
    )
    assert.ok(server.value, server.error)
    await page.reload()
    const purpose = '查询当地时间、跨时区换算、推算过去的时间'
    await button('MCP 服务').click()
    await page.getByText(purpose, { exact: true }).waitFor()
    await button('关闭').click()
    await button('添加员工').click()
    await page.getByRole('tab', { name: 'MCP' }).click()
    await page
      .locator('.service-heading')
      .filter({ hasText: '时间与时区' })
      .getByText(purpose)
      .waitFor()
    assert.equal(await page.locator('.option').count(), 3)
    const search = page.getByPlaceholder('搜索工具、服务或分类')
    await search.fill('跨时区换算')
    assert.equal(await page.locator('.option').count(), 1)
    assert.match(await page.locator('.option').innerText(), /convert_time/)
    await page.locator('.option input').check()
    await search.fill('get_current_time')
    assert.match(await page.locator('.option').innerText(), /东京/)
    await search.fill('')
    assert.equal(
      await page.locator('.option input:checked').inputValue(),
      server.value + ':convert_time',
    )
    await button('关闭').click()
    await button('团队任务').click()
    await button('配置外部接入').click()
    await page.getByLabel('临时员工的默认模型').selectOption(saved.value + ':model-1')
    await page.getByLabel('客户端名称').fill('test STDIO')
    await button('生成连接配置').click()
    const text = await page.getByLabel('私密连接配置').inputValue()
    const config = JSON.parse(text).mcpServers.studio
    assert.equal(
      config.args[0],
      join(
        executablePath ? join(dirname(executablePath), 'resources') : process.cwd(),
        'mcp',
        'server.cjs',
      ),
    )
    await button('Codex · TOML').click()
    assert.match(await page.getByLabel('私密连接配置').inputValue(), /^\[mcp_servers.studio\]/)
    await button('dsh · YAML').click()
    assert.match(await page.getByLabel('私密连接配置').inputValue(), /transport: stdio/)
    await button('我已保存').click()
    await page.getByText('MCP · 在线').waitFor()
    const invoke = async (name, args = {}) => {
      const child = spawn(config.command, config.args, {
        windowsHide: true,
        env: { ...process.env, ...config.env },
      })
      let raw = ''
      child.stdout.setEncoding('utf8')
      child.stdout.on('data', (s) => (raw += s))
      const done = once(child, 'close')
      child.stdin.end(
        [
          ['initialize', { protocolVersion: '2025-06-18' }],
          ['notifications/initialized', {}],
          ['tools/call', { name, arguments: args }],
        ]
          .map(([method, params], i) =>
            JSON.stringify({
              jsonrpc: '2.0',
              id: i === 1 ? undefined : i,
              method,
              params,
            }),
          )
          .join('\n') + '\n',
      )
      assert.equal((await done)[0], 0)
      const response = raw
        .trim()
        .split('\n')
        .map((s) => JSON.parse(s))
        .find((v) => v.id === 2)
      assert.ok(response?.result?.structuredContent, raw.slice(0, 500))
      return response.result.structuredContent
    }
    const task = await invoke('studio_submit_task', {
      requestId: 'a',
      goal: '隔离测试',
      members: [{ key: 'foo', role: '测试人员', tools: [server.value + ':convert_time'] }],
      assignments: [{ key: 'j1', member: 'foo', instruction: '测试' }],
    })
    await page.getByRole('button', { name: /任务列表/ }).click()
    await page
      .locator('.team-tasks')
      .getByRole('button', { name: /隔离测试/ })
      .click()
    const grant = page.getByRole('checkbox', { name: /本任务完全访问/ })
    assert.equal(await grant.isChecked(), false)
    await button('授权本次任务').click()
    const approval = page.getByRole('dialog', { name: /申请调用 convert_time/ })
    await approval.waitFor()
    await approval.getByText(/换算成另一个时区/).waitFor()
    assert.equal(toolCalls, 0)
    await approval.getByRole('button', { name: '本任务完全访问' }).click()
    await approval.waitFor({ state: 'hidden' })
    await page.getByText('待外部 AI 审查', { exact: true }).first().waitFor()
    assert.equal(toolCalls, 2)
    await button('恢复逐次确认').click()
    await page.getByText('MCP · 按工具权限确认').waitFor()
    await page
      .locator('.pin .work-label')
      .filter({ hasText: '已交付' })
      .waitFor({ state: 'attached' })
    assert.match(await page.locator('.pin .work-label').first().innerText(), /1\/1/)
    const { taskId, revision } = await invoke('studio_get_task', {
      taskId: task.taskId,
    })
    const results = await invoke('studio_get_results', { taskId })
    assert.equal(results.items[0].result, '测试结果已交付')
    await invoke('studio_request_review', {
      taskId,
      requestId: 'b',
      revision,
      summary: '已完成检查',
    })
    await page.getByText('已完成检查', { exact: true }).first().waitFor()
    const closePanel = () =>
      page.locator('.ws-panel > .ws-heading button[title="关闭"]').first().click()
    await closePanel()
    await button('任务中心').click()
    await page.getByText('已完成检查', { exact: true }).waitFor()
    await closePanel()
    await page.locator('.pin.place').filter({ hasText: '老板办公室' }).click()
    await page.getByText('已完成检查', { exact: true }).waitFor()
    await closePanel()
    await page.locator('.work-label').click()
    await page.locator('.personal-results .reply').filter({ hasText: '测试结果已交付' }).waitFor()
    await button('任务全貌').click()
    await button('验收并解散团队').click()
    const modal = page.getByRole('dialog', { name: '验收并解散团队？' })
    await modal.waitFor()
    await modal.getByRole('button', { name: '取消' }).click()
    await modal.waitFor({ state: 'hidden' })
    await button('验收并解散团队').click()
    await modal.getByRole('button', { name: '确认验收并解散' }).click()
    await page.getByText('已结束', { exact: true }).first().waitFor()
    await page.locator('.pin .work-label').waitFor({ state: 'detached' })
    assert.equal((await invoke('studio_get_task', { taskId })).state, 'closed')
    await closePanel()
    const sample = await page.evaluate(() =>
      window.studio.workspace.call('saveStaff', {
        name: '名册删除测试',
        role: '测试',
        style: 1,
        prompt: '只用于隔离测试',
        connection: null,
        skills: [],
        grants: [],
      }),
    )
    assert.ok(sample.value, sample.error)
    await page.reload()
    await page.locator('.pin:not(.place)').filter({ hasText: '名册删除测试' }).waitFor()
    await page
      .locator('.ws-top')
      .getByRole('button', { name: /员工名册/ })
      .click()
    const remove = button('删除员工 名册删除测试')
    await remove.click()
    const confirmDelete = page.getByRole('dialog', { name: '删除员工？' })
    await confirmDelete.getByRole('button', { name: '取消' }).click()
    await remove.click()
    await confirmDelete.getByRole('button', { name: '确认删除' }).click()
    await page.getByText(/名册为空/).waitFor()
    await page.locator('.pin:not(.place)').waitFor({ state: 'detached' })
    await page.reload()
    await page.locator('.ws-welcome').waitFor()
    assert.deepEqual(errors, [])
  },
)
