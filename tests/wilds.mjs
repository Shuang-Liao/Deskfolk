import { openTown } from './desktop-town.mjs'
import { _electron as electron } from 'playwright-core'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempSync } from 'node:fs'
import assert from 'node:assert/strict'
const user = mkdtempSync(join(tmpdir(), 'deskfolk-wilds-'))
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
  const storage = () => w.evaluate(() => window.studio.storage.load().then((s) => s.progress))
  const esc = () => w.keyboard.press('Escape')
  const map = async () => {
    if (!(await w.locator('.wilds.overview').count())) await w.keyboard.press('m')
    await w.locator('.wilds.overview').waitFor()
  }
  const picture = async (name) => {
    await w.waitForTimeout(350)
    await w.screenshot({ path: join(tmpdir(), 'deskfolk-' + name + '.png') })
  }
  const visit = async (name) => {
    await map()
    await button(name)
    await w.getByRole('dialog', { name, exact: true }).waitFor()
    console.log(name)
  }
  // Read the meter and reel on the same animation frame, even when the host is slow.
  const reelAt = (ready) =>
    w.waitForFunction((desired) => {
      const meter = document.querySelector('.gauge')
      if (!meter || meter.dataset.ready !== String(desired)) return false
      meter.closest('.reel').querySelector('.confirm').click()
      return true
    }, ready)
  const cast = async (name, miss = false) => {
    await map()
    await button(name)
    await w.getByRole('dialog', { name: '湖畔钓鱼' }).waitFor()
    if (miss) {
      await reelAt(false)
      await w.getByText(/脱钩/).waitFor()
      await w.getByText('再钓一竿').click()
    }
    await w.locator('.gauge').waitFor()
    if (miss) await picture('fishing')
    await reelAt(true)
    await w.getByText(/首次发现/).waitFor()
    await button('结束钓鱼')
    console.log(name + ' OK')
  }
  await openTown(w, 0)
  await button('溪桥街')
  await picture('pine')
  await w.locator('.theme-choice select').selectOption('town:harbor')
  await picture('harbor')
  await button('探险 · 湖畔钓鱼 →')
  await w.locator('.wilds').waitFor()
  await map()
  await picture('moonlake')
  await w.locator('.theme-choice select').selectOption('town')
  await picture('lake')
  await w.keyboard.press('m')
  await w.keyboard.down('d')
  await w.waitForTimeout(1100)
  await w.keyboard.up('d')
  await picture('explore')
  await cast('北栈桥', true)
  await w.locator('.theme-choice select').selectOption('town:harbor')
  await cast('南栈桥')
  await visit('渔夫阿屿')
  await button('领取奖励')
  await esc()
  assert.ok((await storage()).anglerBadge)
  await visit('卷叶蕨')
  await esc()
  await visit('琥珀松果')
  await esc()
  await map()
  await button('去星岩谷')
  await w.locator('.wilds[aria-label=星岩谷]').waitFor()
  await map()
  await picture('moonridge')
  await w.locator('.theme-choice select').selectOption('town')
  await picture('ridge')
  for (const mineral of ['浅蓝晶', '蜜蜡石', '日光石', '霜晶']) {
    await visit(mineral)
    await esc()
  }
  await visit('矿洞工坊')
  await button('打造鱼竿')
  await esc()
  await w.keyboard.press('b')
  await w.getByText(/双桥钓手.*晶石鱼竿/).waitFor()
  await picture('journal')
  await esc()
  await visit('山间营地')
  await button('回街上')
  await w.locator('.theme-choice select').selectOption('town:harbor')
  await button('← 回办公室')
  await picture('night-office')
  const saved = await storage()
  assert.equal(Object.keys(saved.catches).length, 2)
  assert.equal(saved.discoveries.length, 6)
  assert.equal(saved.life.items.ore, 12)
  assert.equal(saved.life.items.fish, 2)
  assert.equal(saved.life.energy, 22)
  assert.ok(saved.crystalRod)
  assert.ok(saved.moonlight)
  await w.reload()
  await w.locator('.pin').first().waitFor()
  await button('溪桥街')
  await w.keyboard.press('g')
  await w.locator('.wilds.night').waitFor()
  await w.keyboard.press('b')
  await w.getByText(/双桥钓手.*晶石鱼竿/).waitFor()
  await esc()
  assert.equal((await storage()).coins, saved.coins)
  assert.deepEqual((await storage()).catches, saved.catches)
  await esc()
  await w.locator('.village').waitFor()
  assert.deepEqual(errors, [])
  console.log('Both biomes, rod, journal, style and persistence OK')
} catch (e) {
  const w = await app.firstWindow()
  console.log(await w.locator('main').innerText())
  await w.screenshot({ path: join(tmpdir(), 'deskfolk-fail.png') })
  throw e
} finally {
  await app.close()
}
