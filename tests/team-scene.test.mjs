import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { Scene } from 'three'
import { layoutFor } from '../src/scene/layout.ts'

// Resolve the same two extensionless local imports as Vite without bundling the scene.
const hooks = registerHooks({
  resolve(specifier, context, next) {
    const local = ['./helpers/geometry', './materials'].includes(specifier)
    return next(local ? specifier + '.ts' : specifier, context)
  },
})
const { teamActivity } = await import('../src/scene/teamActivity.ts')
hooks.deregister()

test('the receiving desk tracks its upstream employee, signals delivery once, and clears on dismissal', () => {
  const scene = new Scene()
  const layout = layoutFor(3)
  const desks = teamActivity(scene, layout)
  const people = [{ id: 81 }, { id: 106 }, { id: 52 }]
  const unrelated = { status: '待命' }
  const product = { status: '工作中', work: { taskId: 'project', job: 'plan', done: 0 } }
  const qa = {
    status: '等上游',
    work: { taskId: 'project', job: 'test', done: 0, upstream: [106] },
  }
  const sync = () => desks.sync(people, [unrelated, product, qa])
  const now = () => performance.now() / 1000
  sync()
  assert.equal(desks.frame(0, now()), undefined)
  const sender = desks.frame(1, now())
  const recipient = desks.frame(2, now())
  assert.ok(sender.active)
  assert.ok(recipient.look < 0)
  assert.equal(recipient.packet.visible, false)
  assert.equal(sender.tray.visible, false)
  product.status = '已交付'
  product.work.done = 1
  qa.status = '工作中'
  sync()
  assert.equal(sender.active, false)
  assert.ok(sender.report > 0)
  assert.equal(sender.tray.visible, true)
  assert.equal(recipient.active, true)
  assert.equal(recipient.look, 0)
  assert.equal(recipient.packet.visible, true)
  const start = recipient.start
  desks.frame(2, start + 0.7)
  assert.ok(
    Math.abs(recipient.packet.position.x - (layout.stations[1].x + layout.stations[2].x) / 2) <
      0.01,
  )
  desks.frame(2, start + 1.5)
  assert.equal(recipient.packet.visible, false)
  sync()
  assert.equal(recipient.packet.visible, false)
  qa.status = '等待授权'
  sync()
  assert.equal(recipient.active, false)
  qa.status = '工作中'
  sync()
  assert.equal(recipient.active, true)
  assert.equal(recipient.packet.visible, false)
  desks.sync(people, [unrelated, unrelated, unrelated])
  assert.equal(sender.root.visible, false)
  assert.equal(recipient.root.visible, false)
})
