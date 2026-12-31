import { openTown } from './desktop-town.mjs'
import { _electron as electron } from 'playwright-core'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempSync } from 'node:fs'
import assert from 'node:assert/strict'

const user = mkdtempSync(join(tmpdir(), 'studio-bond-'))
const app = await electron.launch({
  args: ['--user-data-dir=' + user, '.', '--deskfolk-dev', '--deskfolk-test-hidden'],
})
try {
  const w = await app.firstWindow()
  const errors = []
  w.on('pageerror', (e) => errors.push(e.message))
  w.setDefaultTimeout(32000)
  async function visit(i) {
    await w.locator('.load').waitFor({ state: 'hidden' })
    await w.locator('.pin').nth(i).click()
    await w.locator('.bond').waitFor()
  }
  await openTown(w, 12)
  await w.mouse.move(10, 50)
  await w.waitForTimeout(600)
  await w.screenshot({ path: join(tmpdir(), 'deskfolk-office.png') })
  await visit(4)
  for (const label of ['打招呼', '送咖啡', '问进度', '鼓励', '鼓励']) {
    await w.getByRole('button', { name: label, exact: true }).click()
    await w.locator('.portrait').waitFor()
    if (label === '送咖啡') {
      await w.waitForTimeout(650)
      await w.screenshot({ path: join(tmpdir(), 'studio-bond.jpg') })
    }
    console.log(await w.locator('.bond p').innerText())
  }
  assert.equal(await w.locator('.bondHead span').innerText(), '默契 4')
  await w.keyboard.press('Escape')
  await w.locator('.portrait').waitFor({ state: 'detached' })
  await visit(3)
  assert.equal(await w.locator('.bondHead span').innerText(), '默契 0')
  await w.reload()
  const theme = w.getByRole('combobox', { name: '主题', exact: true })
  assert.equal(await theme.inputValue(), 'town')
  await visit(4)
  await theme.selectOption('studio')
  await w.getByRole('button', { name: '送咖啡', exact: true }).click()
  assert.equal(await w.locator('.bondHead span').innerText(), '默契 4')
  await theme.selectOption('town')
  assert.equal(await w.locator('.bondHead span').innerText(), '默契 4')
  await w.keyboard.press('Escape')
  const button = (name) => w.getByRole('button', { name, exact: true }).click()
  await button('经营小镇')
  await button('成长')
  await w.locator('.town select').selectOption('4')
  await w.getByRole('button', { name: '学习' }).first().click()
  await w.getByText('已学习', { exact: true }).waitFor()
  await button('商店')
  await button('25 金币')
  await w.getByText('已布置', { exact: true }).waitFor()
  await button('动态')
  await w.getByPlaceholder('例如，优化手机端登录页').fill('优化手机端登录页')
  await button('开工')
  const assignment = w.locator('.assignment-plan select')
  assert.equal(await assignment.count(), 3)
  assert.equal(await assignment.nth(1).inputValue(), '6')
  await assignment.first().selectOption('3')
  await button('确认开工')
  await w.locator('.flow').filter({ hasText: '顾岩' }).waitFor()
  await theme.selectOption('studio')
  await w.locator('.flow').filter({ hasText: '陆远' }).waitFor()
  await button('验收模拟项目')
  await button('成就')
  await w.getByText('已解锁', { exact: true }).first().waitFor()
  await w.reload()
  assert.equal(await theme.inputValue(), 'studio')
  await button('经营小镇')
  assert.match(await w.locator('.balance').innerText(), /30 金币/)
  assert.deepEqual(errors, [])
} finally {
  await app.close()
}
