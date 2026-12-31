import { openTown } from './desktop-town.mjs'
import { _electron as electron } from 'playwright-core'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempSync } from 'node:fs'
import assert from 'node:assert/strict'
const user = mkdtempSync(join(tmpdir(), 'deskfolk-village-'))
const app = await electron.launch({
  args: [
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    '--user-data-dir=' + user,
    '.',
    '--deskfolk-dev',
    '--deskfolk-test-hidden',
  ],
})
try {
  const w = await app.firstWindow(),
    errors = []
  w.on('pageerror', (e) => errors.push(e.message))
  w.setDefaultTimeout(32000)
  const button = (name) => w.getByRole('button', { name, exact: true }).click()
  const visit = async (name) => {
    if (await w.locator('.indoor').count()) await esc()
    await button(name)
    await w.locator('.indoor').waitFor()
    assert.equal(await w.getByRole('dialog').count(), 0)
    await w.locator('.indoorTags .shopSign').click()
    await w.getByRole('dialog', { name, exact: true }).waitFor()
    console.log(name)
  }
  const street = w.locator('.village')
  const esc = () => w.keyboard.press('Escape')
  await openTown(w, 5)
  await button('第一人称')
  await w.keyboard.down('s')
  await street.waitFor()
  await w.keyboard.up('s')
  await w.waitForTimeout(400)
  await w.screenshot({ path: join(tmpdir(), 'deskfolk-street.png') })
  await w.keyboard.down('w')
  await street.waitFor({ state: 'detached' })
  await w.keyboard.up('w')
  await button('溪桥街')
  await visit('委托所')
  await w.screenshot({ path: join(tmpdir(), 'deskfolk-guild.png') })
  await button('查看模拟委托')
  await w.locator('.town').waitFor()
  await esc()
  await visit('邮局')
  await w.getByPlaceholder('写下下一件事').fill('明早确认测试结果')
  await button('记下')
  await w.locator('.note input').check()
  await esc()
  await visit('咖啡馆')
  await button('25 分钟')
  await esc()
  await w.keyboard.press('e')
  await button('取消计时')
  await esc()
  await visit('木匠铺')
  await button('看看家具')
  await button('25 金币')
  await esc()
  if (await w.locator('.indoor').count()) await esc()
  await button('工作室')
  await street.waitFor({ state: 'detached' })
  await w.reload()
  await w.locator('.pin').first().waitFor()
  await button('溪桥街')
  await visit('邮局')
  assert.ok(await w.locator('.note input').isChecked())
  await button('查询员工位置')
  await w.getByTitle('前往夏柠', { exact: true }).click()
  await w.locator('.prompt').filter({ hasText: '夏柠' }).waitFor()
  await w.evaluate(async () => {
    const { progress } = await window.studio.storage.load()
    await window.studio.storage.saveTown({ ...progress, owned: [2] })
  })
  await w.reload()
  await w.locator('.pin').first().waitFor()
  await w.keyboard.press('f')
  await w.keyboard.down('s')
  await street.waitFor()
  await w.keyboard.up('s')
  assert.deepEqual(errors, [])
  console.log('Village navigation, notes, timer, shop and office return OK')
} catch (error) {
  const w = await app.firstWindow()
  console.error(await w.locator('main').innerText())
  await w.screenshot({ path: join(tmpdir(), 'deskfolk-village-fail.png') })
  throw error
} finally {
  await app.close()
}
