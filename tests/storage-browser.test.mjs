import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

test('Storage adapters in the Vite browser preview', async (t) => {
  const server = await createServer({ server: { host: '127.0.0.1', port: 0, open: false } })
  t.after(() => server.close())
  await server.listen()
  const browser = await chromium.launch({ channel: process.env.DESKFOLK_BROWSER || 'chrome' })
  t.after(() => browser.close())
  const url = 'http://127.0.0.1:' + server.httpServer.address().port + '/storage-test'
  async function pageForTest() {
    const page = await browser.newPage()
    await page.route(url, (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Storage</title>' }),
    )
    await page.goto(url)
    return page
  }

  await t.test(
    'Web imports legacy values once and saves edits and preferences in IndexedDB',
    async () => {
      const page = await pageForTest()
      const initial = await page.evaluate(async () => {
        const { openStorage } = await import('/src/services/storage/index.ts')
        const { defaults } = await import('/src/utils/team.ts')
        const team = defaults()
        team[3].name = '旧姓名'
        localStorage.setItem('phm-team', JSON.stringify(team))
        localStorage.setItem('studio-live', '1')
        const { adapter, employees, preferences } = await openStorage()
        await adapter.updateEmployee(employees[3].id, { name: '新姓名', role: '测试', style: 1 })
        await adapter.setPreference('tags', false)
        await adapter.setPreference('high', true)
        return [
          employees[3].name,
          preferences.live,
          JSON.parse(localStorage.getItem('phm-team'))[3].name,
        ]
      })
      assert.deepEqual(initial, ['旧姓名', true, '旧姓名'])
      await page.reload()
      const restored = await page.evaluate(async () => {
        Storage.prototype.getItem = () => {
          throw Error('unexpected legacy read')
        }
        const { openStorage } = await import('/src/services/storage/index.ts')
        const { employees, preferences } = await openStorage()
        return [employees.length, employees[3].name, preferences]
      })
      assert.deepEqual(restored, [12, '新姓名', { live: true, tags: false, high: true }])
    },
  )

  await t.test('Deskfolk imports town, per-desk bonds and the newer roster together', async () => {
    const page = await pageForTest()
    const imported = await page.evaluate(async () => {
      const { openStorage } = await import('/src/services/storage/index.ts')
      const { defaults } = await import('/src/utils/team.ts')
      const { createTown } = await import('/src/utils/town.ts')
      const team = defaults()
      localStorage.setItem('phm-team', JSON.stringify(team))
      team[1].name = '新人'
      localStorage.setItem('deskfolk-team', JSON.stringify(team))
      const legacy = createTown()
      legacy.coins = 75
      for (const person of legacy.people) delete person.bond
      localStorage.setItem('deskfolk-town-v1', JSON.stringify(legacy))
      localStorage.setItem(
        'studio-bond-v1-1',
        JSON.stringify({ score: 6, day: 'yesterday', done: ['wave'] }),
      )
      const { progress, employees, adapter } = await openStorage()
      const values = [employees[1].name, progress.coins, progress.people[1].bond.score]
      progress.coins++
      progress.people[1].bond.score++
      await adapter.saveTown(progress)
      return values
    })
    assert.deepEqual(imported, ['新人', 75, 6])
    await page.reload()
    const restored = await page.evaluate(async () => {
      const { openStorage } = await import('/src/services/storage/index.ts')
      const { progress } = await openStorage()
      return [progress.coins, progress.people[1].bond.score, progress.people[2].bond.score]
    })
    assert.deepEqual(restored, [76, 7, 0])
  })

  await t.test(
    'Failed imports roll back and concurrent initialization preserves the first commit',
    async () => {
      const page = await pageForTest()
      const result = await page.evaluate(async () => {
        const { openIndexedDB } = await import('/src/services/storage/indexedDb.ts')
        const { defaults } = await import('/src/utils/team.ts')
        const [a, b] = await Promise.all([openIndexedDB(), openIndexedDB()])
        const team = defaults()
        await a.initialize({ team, preferences: { live: 1 } }).then(
          () => {
            throw Error('bad preference accepted')
          },
          () => {},
        )
        const empty = await b.load()
        const [first, second] = await Promise.all([
          a.initialize({ team, preferences: { tags: false } }),
          b.initialize({ team, preferences: { tags: true } }),
        ])
        const [one, two] = first.employees
        await Promise.all([
          a.updateEmployee(one.id, { ...one, name: '更新甲' }),
          b.updateEmployee(two.id, { ...two, name: '更新乙' }),
        ])
        return [
          empty,
          first.preferences.tags,
          second.preferences.tags,
          (await b.load()).employees.slice(0, 2).map((e) => e.name),
        ]
      })
      assert.deepEqual(result, [null, false, false, ['更新甲', '更新乙']])
    },
  )

  await t.test(
    'Desktop selects the preload adapter and never falls back to Web on failure',
    async () => {
      const page = await pageForTest()
      const result = await page.evaluate(async () => {
        const { openStorage } = await import('/src/services/storage/index.ts')
        const { defaults } = await import('/src/utils/team.ts')
        const storage = {
          load: async () => ({
            employees: defaults().map((person, i) => ({ ...person, id: i + 1 })),
            preferences: Object.freeze({}),
          }),
        }
        window.studio = { storage }
        const state = await openStorage()
        state.preferences.high = true
        const selected = state.adapter === storage
        storage.load = async () => {
          throw Error('SQLite unavailable')
        }
        const error = await openStorage().catch((e) => e.message)
        return [selected, error, await indexedDB.databases()]
      })
      assert.deepEqual(result, [true, 'SQLite unavailable', []])
    },
  )
})
