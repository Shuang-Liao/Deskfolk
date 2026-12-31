import assert from 'node:assert/strict'
import { createServer } from 'vite'
const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, watch: null },
})
try {
  const { town, observeTurn, buy, acceptProject, startProject, advanceProject } =
    await server.ssrLoadModule('/src/composables/town.ts')
  const working = { id: 'one', turn: 'a', status: '工作中', owned: true, slot: 4, child: {} }
  const done = { ...working, status: '已完成' }
  observeTurn(done)
  observeTurn({ ...done, owned: false }, working)
  observeTurn({ ...done, status: '失败' }, working)
  observeTurn({ ...done, turn: 'b' }, working)
  assert.equal(town.real, 0)
  observeTurn(done, working)
  observeTurn(done, working)
  assert.equal(town.real, 1)
  assert.equal(town.coins, 90)
  assert.equal(town.people[4].xp, 30)
  buy(2)
  assert.equal(town.owned.length, 0)
  startProject('bug', 0)
  acceptProject()
  assert.equal(town.bugs, 0)
  for (let i = 0; i < 3; i++)
    advanceProject(Array(12).fill({ name: 'Test', role: 'Test', style: 0 }))
  acceptProject()
  acceptProject()
  assert.equal(town.bugs, 1)
  buy(2)
  buy(2)
  assert.equal(town.coins, 15)
  const { restoreTown, rollEvent, recommend, member, growth, indexOfMember, stepsFor } =
    await server.ssrLoadModule('/src/composables/town.ts')
  const { createTown } = await server.ssrLoadModule('/src/utils/town.ts')
  const old = createTown()
  old.people[0].xp = 44
  old.project = { title: '旧任务', team: [0, 4, 8], stage: 1, event: -1 }
  old.event = 1
  old.coins = 71
  delete old.desktopTheme
  delete old.staffGrowth
  restoreTown(old, true)
  assert.equal(town.desktopTheme, 'studio')
  assert.deepEqual(town.legacyActivity.project, old.project)
  assert.equal(town.project, null)
  assert.equal(town.event, -1)
  assert.equal(town.coins, 71)
  assert.equal(rollEvent([]), false)
  assert.deepEqual(recommend([], '需求'), [])
  const staff = Array.from({ length: 13 }, (_, i) => ({
    id: i + 1,
    name: '小林',
    role: ['开发工程师', '测试工程师', '产品经理'][i] ?? '自定义',
    style: 0,
  }))
  for (const n of [1, 2, 3, 13]) {
    const team = staff.slice(0, n)
    assert.equal(rollEvent(team), true)
    assert.ok(indexOfMember(team, town.author) >= 0)
    assert.equal(rollEvent(team), false)
    const crew = recommend(team, '优化界面', town.event)
    assert.equal(crew.length, Math.min(n, 3))
    assert.equal(new Set(crew).size, crew.length)
    assert.equal(stepsFor(n).length, crew.length)
    if (n === 13) crew[1] = member(team, 12)
    const before = team.map((_, i) => growth(member(team, i)).xp)
    const coins = town.coins
    startProject('测试', town.event, crew)
    assert.equal(town.event, -1)
    assert.deepEqual(town.project.team, crew)
    town.desktopTheme = 'town'
    restoreTown(JSON.parse(JSON.stringify(town)), true)
    assert.equal(town.desktopTheme, 'town')
    const reordered = team.toReversed()
    for (let i = 0; i < crew.length; i++) {
      acceptProject()
      assert.equal(town.coins, coins)
      advanceProject(reordered)
    }
    acceptProject()
    acceptProject()
    assert.equal(town.coins, coins + 25)
    assert.equal(town.project, null)
    assert.ok(town.log.every((line) => !line.includes('undefined')))
    team.forEach((_, i) => {
      const key = member(team, i)
      assert.equal(growth(key).xp, before[i] + (crew.includes(key) ? 20 : 0))
    })
  }
  assert.equal(town.people[0].xp, 44)
  const xp = growth(member(staff, 12)).xp
  observeTurn({ ...done, slot: 12 }, { ...working, slot: 12 })
  assert.equal(growth(member(staff, 12)).xp, xp)
  console.log('Empty roster, legacy isolation, adaptive teams, saved IDs and rewards OK')
  console.log('Turn rewards, incident resolution, purchase guards OK')
} finally {
  await server.close()
}
