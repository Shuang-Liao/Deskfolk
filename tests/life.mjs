import { openTown } from './desktop-town.mjs'
import { _electron as electron } from 'playwright-core'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempSync } from 'node:fs'
import assert from 'node:assert/strict'
const app = await electron.launch({
  args: [
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    '--user-data-dir=' + mkdtempSync(join(tmpdir(), 'deskfolk-life-')),
    '.',
    '--deskfolk-dev',
    '--deskfolk-test-hidden',
  ],
})
const w = await app.firstWindow()
const errors = []
w.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e.message)
})
// Hidden Electron windows can deliver only a few animation frames per second.
// Wait for the same stored milestones even on a software renderer.
const animationTimeout = 45000
w.setDefaultTimeout(animationTimeout)
const press = (key) => w.keyboard.press(key),
  esc = () => press('Escape')
const hit = (name) => w.getByRole('button', { name, exact: true }).click()
const progress = () => w.evaluate(async () => (await window.studio.storage.load()).progress.life)
const snap = async (name) => {
  await w.waitForTimeout(380)
  await w.screenshot({ path: join(tmpdir(), 'deskfolk-' + name + '.png') })
}
const waitFor = async (predicate) => {
  const start = Date.now()
  while (!predicate((await progress()) ?? { items: {} })) {
    if (Date.now() - start > animationTimeout) throw Error('Progress stalled')
    await w.waitForTimeout(100)
  }
}
const overview = async () => {
  if (!(await w.locator('.grove.overview').count())) await press('m')
  await w.locator('.grove.overview').waitFor()
}
const click = async (x, y) => {
  const b = await w.locator('.grove .terrain').boundingBox()
  await w.mouse.click(b.x + (x * b.width) / 1536, b.y + (y * b.height) / 864)
}
const guild = async () => {
  await hit('委托所')
  await w.locator('.indoor').waitFor()
  await snap('interior')
  await w.locator('.indoorTags .shopSign').click()
  await w.locator('.conversation').waitFor()
}
const sleep = async () => {
  await press('i')
  await hit('休息到明天')
  await hit('确认结束今天')
  await esc()
}
try {
  await openTown(w, 0)
  // Load an older town without field or social data.
  await w.evaluate(async () => {
    const { progress } = await window.studio.storage.load()
    if (progress) {
      delete progress.life
      await window.studio.storage.saveTown(progress)
    }
  })
  await w.reload()
  await w.locator('.pin').first().waitFor()
  await hit('溪桥街')
  await hit('杉风林场 →')
  await w.locator('.grove .mapZoom').getByText('255%', { exact: true }).waitFor()
  await snap('grove')
  await w.mouse.move(450, 470)
  await w.mouse.wheel(0, -135)
  await w.waitForFunction(
    () => parseInt(document.querySelector('.mapZoom button:nth-child(2)').textContent) > 255,
  )
  await w.mouse.wheel(0, 650)
  await w.waitForFunction(
    () => parseInt(document.querySelector('.mapZoom button:nth-child(2)').textContent) < 255,
  )
  const terrain = w.locator('.grove .terrain')
  const start = await terrain.boundingBox()
  await w.mouse.down({ button: 'right' })
  await w.mouse.move(340, 440, { steps: 5 })
  await w.mouse.up({ button: 'right' })
  assert.ok((await terrain.boundingBox()).x < start.x - 40)
  await overview()
  await snap('grove-map')
  await press('1')
  await click(221, 290)
  await w.getByText(/请换用/).waitFor()
  assert.match(await w.locator('.energy').innerText(), /30\s*\/\s*30/)
  // Loading an old save or picking the wrong tool must not write defaults back.
  assert.equal(await progress(), undefined)
  await press('3')
  await click(221, 290)
  await waitFor((l) => l.items.wood === 4)
  await press('2')
  await click(334, 276)
  await waitFor((l) => l.items.ore === 3)
  await overview()
  await click(424, 505)
  await waitFor((l) => l.items.ore === 6)
  await press('1')
  await click(180, 468)
  await waitFor((l) => l.items.fiber === 8)
  assert.equal((await progress()).energy, 22)
  await press('i')
  await hit('制作')
  await snap('craft')
  await w.locator('.lifeRow').filter({ hasText: '誓约戒指' }).getByRole('button').click()
  await waitFor((l) => l.ring && l.items.ore === 0)
  await esc()
  console.log('Wheel, tools, area harvest and ring OK')
  await overview()
  await hit('林间小屋')
  await w.locator('.grove[aria-label=林间小屋]').waitFor()
  await snap('cabin')
  await hit('出门')
  await w.locator('.grove[aria-label=杉风林场]').waitFor()
  await hit('← 溪桥街')
  await guild()
  await hit('问一问')
  await hit('西边的路通哪里？')
  await w.getByText(/走到上街最西头/).waitFor()
  await hit('聊聊 +1')
  await hit('送礼')
  await hit('纤维 × 4 +3')
  await hit('帮忙 · 纤维 × 2 +3')
  await hit('表白 · 6 心')
  await hit('约会 · 0')
  await hit('一张照片')
  await snap('firstdate')
  await hit('一起回去 ♥ +2')
  await snap('friend')
  await esc()
  await sleep()
  await press('e')
  await hit('约会 · 1')
  await hit('是星星')
  await snap('date')
  await hit('一起回去 ♥ +2')
  await hit('求婚 · 10 心、两次约会和戒指')
  await waitFor((l) => l.engaged === 2 && !l.ring)
  await esc()
  await sleep()
  await esc()
  await hit('杉风林场 →')
  await w.locator('.grove').waitFor()
  await w.locator('.grove .mapZoom').getByText('255%', { exact: true }).waitFor()
  await overview()
  await hit('花拱门')
  await w.getByRole('dialog', { name: '婚礼' }).waitFor()
  await snap('wedding')
  await hit('我愿意')
  await waitFor((l) => l.wedding === 3)
  await w.locator('.theme-choice select').selectOption('town:harbor')
  await snap('spouse')
  await sleep()
  await waitFor((l) => l.day === 4)
  const saved = await progress()
  assert.equal(saved.items.fiber, 2)
  assert.deepEqual(saved.cuts, {})
  await w.reload()
  await w.locator('.pin').first().waitFor()
  await hit('溪桥街')
  await hit('杉风林场 →')
  await snap('moonfarm')
  await w.getByTitle('工作室设置').click()
  await hit('English')
  await esc()
  await w.locator('.grove[aria-label="Cedar Grove"]').waitFor()
  await press('i')
  await hit('Neighbors')
  await snap('life-en')
  assert.doesNotMatch(await w.locator('.lifeCard').innerText(), /[\u4e00-\u9fff]/)
  await esc()
  assert.deepEqual(await progress(), saved)
  assert.deepEqual(errors, [])
  console.log('Cabin, visits, gifts, dates, marriage, regrowth and persistence OK')
} catch (e) {
  await snap('life-fail')
  console.error(await w.locator('main').innerText(), await progress())
  throw e
} finally {
  await app.close()
}
