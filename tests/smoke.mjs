import { openTown } from './desktop-town.mjs'
import { _electron as electron } from 'playwright-core'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempSync } from 'node:fs'
import assert from 'node:assert/strict'
const user = mkdtempSync(join(tmpdir(), 'deskfolk-studio-tests-'))
const packaged = process.argv[2]
const app = await electron.launch({
  args: [
    '--user-data-dir=' + user,
    ...(packaged ? [] : ['.', '--deskfolk-dev']),
    '--deskfolk-test-hidden',
  ],
  ...(packaged ? { executablePath: resolve(packaged), cwd: tmpdir() } : {}),
  timeout: 35000,
})
try {
  const w = await app.firstWindow()
  const errors = []
  w.on('pageerror', (e) => errors.push(e.message))
  w.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 250))
  })
  w.setDefaultTimeout(18000)
  const press = (key) => w.keyboard.press(key),
    button = (s) => w.getByRole('button', { name: s, exact: true }).click()
  const see = async (s) => w.getByText(s, { exact: true }).first().waitFor({ state: 'visible' })
  const snap = async (name) => {
    await w.waitForTimeout(440)
    await w.screenshot({ path: join(tmpdir(), 'studio' + name + '.png') })
  }
  await w.locator('.load').waitFor({ state: 'hidden' })
  await openTown(w, 12)
  assert.equal(await w.locator('.pin').count(), 15)
  await w.mouse.move(10, 50)
  if (await w.locator('nav .mainBtn').filter({ hasText: 'Codex' }).count()) {
    await w.getByTitle('工作室设置').click()
    await button('切换到离线模拟')
    await w.mouse.move(10, 50)
  }
  await snap('Overview')
  await press('f')
  await w.keyboard.down('w')
  await w.waitForTimeout(500)
  await w.keyboard.up('w')
  await w.keyboard.down('ArrowRight')
  await w.waitForTimeout(820)
  await w.keyboard.up('ArrowRight')
  await w.locator('.prompt').filter({ hasText: '江峰' }).waitFor()
  await press('f')
  await press('t')
  await button('发布模拟任务')
  await see('前端开发')
  await press('Tab')
  const names = await w
    .locator('.employee [title]')
    .evaluateAll((els) => els.map((e) => e.title.slice(2)))
  assert.equal(names.length, 12)
  await press('Escape')
  async function go(i) {
    await press('Tab')
    await w.getByTitle('前往' + names[i], { exact: true }).click()
    await w.locator('.prompt').filter({ hasText: names[i] }).waitFor()
  }
  for (let i = 0; i < 12; i++) {
    await go(i)
    if (i === 4) {
      await w.waitForTimeout(3000)
      await snap('Work')
    }
    await press('e')
    await w.locator('.desk-id h2').filter({ hasText: names[i] }).waitFor()
    await press('Escape')
  }
  console.log('12/12 employee positions and E interactions')
  await go(4)
  await press('e')
  await w.locator('aside').evaluate(async (panel) => {
    await Promise.all(panel.getAnimations().map((animation) => animation.finished))
  })
  await w.getByPlaceholder('追加模拟要求').fill('窄屏显示全部十项')
  await w.getByTitle('发送').click()
  await button('提交测试')
  await go(8)
  await press('e')
  await button('通过复核')
  await w.locator('aside').waitFor()
  await snap('Review')
  await button('退回')
  await press('t')
  await see('柏拉图默认展示十项 · 第 2 轮')
  await button('提交测试')
  await press('t')
  await button('通过复核')
  await button('确认验收')
  await see('已验收')
  await button('重新体验')
  await press('Escape')
  await press('f')
  await press('m')
  await button('召集产品、前端和测试')
  await w.waitForTimeout(3000)
  await snap('Meeting')
  await press('m')
  await button('前往研发会议室')
  await w.locator('.prompt').filter({ hasText: '研发会议室' }).waitFor()
  await press('e')
  await button('结束会议，返回工位')
  await press('f')
  await button('休息区')
  await button('前往咖啡吧')
  await w.locator('.prompt').filter({ hasText: '咖啡休息区' }).waitFor()
  await press('t')
  await button('前往老板办公室')
  await w.locator('.prompt').filter({ hasText: '老板办公室' }).waitFor()
  await press('e')
  await see('发布模拟任务')
  await press('Escape')
  await press('f')
  await press('Tab')
  await w.locator('.employee button').first().click()
  const canvas = await w.locator('.ws-office canvas').first().elementHandle()
  await w.getByTitle('配置员工').click()
  await w.getByLabel('姓名').fill('测试姓名')
  await button('保存修改')
  await w.locator('.desk-id h2').filter({ hasText: '测试姓名' }).waitFor()
  assert.ok(await canvas.evaluate((element) => element.isConnected))
  await press('Escape')
  await w.reload()
  await w.locator('.pin').filter({ hasText: '测试姓名' }).waitFor()
  console.log('task/review/rework/reset, meeting, CEO, customization OK')
  assert.deepEqual(errors, [])
} finally {
  await app.close()
}
