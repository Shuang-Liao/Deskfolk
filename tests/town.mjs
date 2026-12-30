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
  for (let i = 0; i < 3; i++) advanceProject(Array(12).fill('Test'))
  acceptProject()
  acceptProject()
  assert.equal(town.bugs, 1)
  buy(2)
  buy(2)
  assert.equal(town.coins, 15)
  console.log('Turn rewards, incident resolution, purchase guards OK')
} finally {
  await server.close()
}
