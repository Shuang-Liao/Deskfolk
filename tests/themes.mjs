import { openTown } from './desktop-town.mjs'
import { _electron as electron } from 'playwright-core'
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  readdirSync,
  copyFileSync,
  mkdirSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const user = mkdtempSync(join(tmpdir(), 'deskfolk-theme-'))
const app = await electron.launch({
  args: ['--user-data-dir=' + user, '.', '--deskfolk-dev', '--deskfolk-test-hidden'],
  timeout: 60000,
})
try {
  const page = await app.firstWindow({ timeout: 60000 })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(35000)
  const hit = (name) => page.getByRole('button', { name, exact: true }).click()
  const snap = async (name) => {
    await page.waitForTimeout(460)
    await page.screenshot({ path: join(tmpdir(), 'deskfolk-' + name + '.png') })
  }
  const esc = () => page.keyboard.press('Escape')
  const state = () => page.evaluate(async () => (await window.studio.storage.load()).progress)
  await openTown(page, 0)
  const picker = page.locator('.theme-choice select')
  assert.equal(await picker.count(), 1)
  for (const key of ['town:harbor', 'studio', 'town']) {
    await picker.selectOption(key)
    await page.waitForFunction((key) => {
      const office = document.querySelector('main')
      return (
        office.dataset.desktop === (key === 'studio' ? 'studio' : 'town') &&
        document.documentElement.dataset.theme === (key === 'town:harbor' ? 'harbor' : 'prairie')
      )
    }, key)
    assert.equal(await page.locator('.pin:not(.place)').count(), 0)
    await page.locator('.ws-welcome').waitFor()
    assert.equal(await page.locator('.mission, .summary, .palette').count(), 0)
    await snap('empty-' + key.replace(':', '-'))
  }
  await page.getByTitle('工作室设置').click()
  await snap('appearance-zh')
  await hit('English')
  await page.getByText('Themes and character').waitFor()
  await hit('Create sample')
  await page.locator('.theme-choice b').filter({ hasText: 'Maple Walk' }).waitFor()
  await snap('appearance')
  const folder = join(user, 'themes')
  const id = readdirSync(folder)[0]
  const profile = join(folder, id)
  assert.equal((await state()).themeId, id)
  for (const slot of ['street', 'lake', 'ridge', 'grove', 'rooms', 'cabin', 'harvest'])
    assert.ok(
      readFileSync(join(profile, slot + '.png')).equals(
        readFileSync('themes/pine/' + slot + '.png'),
      ),
    )
  const png = readFileSync(join(profile, 'player.png'))
  writeFileSync(join(tmpdir(), 'deskfolk-hero-sheet.png'), png)
  assert.equal(png.readUInt32BE(16), 128)
  assert.equal(png.readUInt32BE(20), 160)
  const manifest = JSON.parse(readFileSync(join(profile, 'theme.json'), 'utf8'))
  manifest.nameEn = 'Fern Hill'
  writeFileSync(join(profile, 'theme.json'), JSON.stringify(manifest))
  copyFileSync('themes/harbor/street.png', join(profile, 'street.png'))
  mkdirSync(join(folder, 'invalid'))
  writeFileSync(join(folder, 'invalid', 'theme.json'), '{}')
  await hit('Refresh')
  await page.locator('.theme-choice b').filter({ hasText: 'Fern Hill' }).waitFor()
  await page.getByRole('alert').filter({ hasText: 'invalid' }).waitFor()
  await esc()
  await snap('office-en')
  await hit('Creek St')
  await page.waitForFunction(() =>
    document.querySelector('.village')?.style.backgroundImage.includes('blob:'),
  )
  await page.getByTitle('Settings', { exact: true }).click()
  // Wait for both the selected theme and a repainted canvas on software renderers.
  async function checkTheme(name, expected) {
    await picker.selectOption({ label: name })
    await page.locator('.theme-choice b').filter({ hasText: name }).waitFor()
    await page.waitForFunction(
      (expected) => {
        const canvas = document.querySelector('.village canvas')
        if (!canvas?.width || !canvas.height) return false
        const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
        const swatch = data.some(
          (v, i) => i % 4 === 0 && v === 218 && data[i + 1] === 135 && data[i + 2] === 65,
        )
        return swatch === expected
      },
      expected,
      { polling: 200 },
    )
  }
  const street = () => page.locator('.village').evaluate((el) => el.style.backgroundImage)
  const originalStreet = await street()
  await checkTheme('Moon Harbor', false)
  await checkTheme('Fern Hill', true)
  assert.equal(await street(), originalStreet)
  await esc()
  await snap('street-en')
  await hit('Explore · Go fishing →')
  await page.getByText('North pier').waitFor()
  await snap('lake-en')
  await page.keyboard.press('b')
  await page.getByRole('dialog', { name: 'Field journal' }).waitFor()
  await esc()
  await esc()
  await page.reload()
  await page.locator('.pin').first().waitFor()
  await page.getByTitle('Settings', { exact: true }).click()
  await page.locator('.theme-choice b').filter({ hasText: 'Fern Hill' }).waitFor()
  assert.equal((await state()).locale, 'en')
  writeFileSync(join(profile, 'player.png'), 'not a PNG')
  await hit('Refresh')
  await page.locator('.theme-choice b').filter({ hasText: 'Pine Valley' }).waitFor()
  await hit('简体中文')
  await picker.selectOption('town:harbor')
  await esc()
  await hit('溪桥街')
  await snap('character')
  assert.equal((await state()).moonlight, true)
  assert.deepEqual(errors, [])
  console.log(
    'Theme template, custom street, bad pack isolation, language and SQLite persistence OK',
  )
} catch (e) {
  const page = await app.firstWindow()
  console.log((await page.locator('body').innerText()).slice(-550))
  await page.screenshot({ path: join(tmpdir(), 'deskfolk-themes-error.png') })
  throw e
} finally {
  await app.close()
}
