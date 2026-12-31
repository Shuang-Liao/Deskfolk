import { _electron as electron } from 'playwright-core'
import { resolve, join } from 'node:path'
import { tmpdir, cpus } from 'node:os'
import { mkdtempSync, rmSync } from 'node:fs'
if (!process.argv[2]) throw Error('Provide the path to the Deskfolk executable')
const executablePath = resolve(process.argv[2])
const cores = cpus().length
const dir = mkdtempSync(join(tmpdir(), 'deskfolk-performance-'))
const start = Date.now()
// Exercise only a disposable profile. The live roster and login settings stay untouched.
const app = await electron.launch({
  executablePath,
  args: ['--user-data-dir=' + dir],
  cwd: tmpdir(),
  timeout: 60000,
})
try {
  const w = await app.firstWindow()
  w.setDefaultTimeout(50000)
  w.on('pageerror', (e) => console.log('error', e.message))
  const ready = async (n = 0) => {
    await w.waitForFunction(
      (n) =>
        !!document.querySelector('.theme-choice select') &&
        document.querySelectorAll('.pin:not(.place)').length === n &&
        !document.querySelector('.load') &&
        !!document.querySelector('canvas')?.width,
      n,
    )
    return w.evaluate(() => {
      const gl = document.querySelector('canvas').getContext('webgl2')
      return [
        innerWidth,
        innerHeight,
        gl.drawingBufferWidth,
        gl.getParameter(
          gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL || gl.RENDERER,
        ),
      ]
    })
  }
  const metrics = () =>
    app.evaluate(({ app }) =>
      app
        .getAppMetrics()
        .map((m) => [
          m.type,
          Math.round(m.memory.workingSetSize / 1024),
          Math.round((m.memory.privateBytes || 0) / 1024),
          m.cpu.cumulativeCPUUsage,
        ]),
    )
  const sample = async (label, delay = 3200) => {
    await w.waitForTimeout(400)
    const t = Date.now(),
      m = await metrics()
    await w.waitForTimeout(delay)
    const end = await metrics(),
      sec = (Date.now() - t) / 1000
    const sums = (a, i) => a.reduce((s, x) => s + x[i], 0)
    console.log(
      label,
      JSON.stringify({
        workingSetMiB: sums(end, 1),
        privateMiB: sums(end, 2),
        cpuPercent: Math.round(((sums(end, 3) - sums(m, 3)) * 100) / (cores * sec)),
        processes: end.map((row) => row.slice(0, 3)),
      }),
    )
  }
  // UI latency proxy, not a hardware present-time measurement.
  const toggle = async () =>
    console.log(
      'switch ms to second animation frame',
      await w.evaluate(async () => {
        const e = document.querySelector('.theme-choice select'),
          res = []
        for (const key of ['town', 'town:harbor', 'studio', 'town', 'town:harbor', 'studio']) {
          const t = performance.now()
          e.value = key
          e.dispatchEvent(new Event('change', { bubbles: true }))
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
          res.push(Math.round(performance.now() - t))
        }
        return res
      }),
    )
  const people = async (n) => {
    await w.evaluate(async (n) => {
      const call = async (op, data) => {
        const r = await window.studio.workspace.call(op, data)
        if (r.error) throw Error(r.error)
        return r.value
      }
      const now = await call('snapshot')
      for (let i = now.staff.length; i < n; i++)
        await call('saveStaff', {
          name: '员工' + (i + 1),
          role: '产品经理',
          style: i % 12,
          prompt: '产品',
          skills: [],
          grants: [],
        })
    }, n)
    const t = Date.now()
    await w.reload()
    await ready(n)
    console.log('reload', n, Date.now() - t)
  }
  const panel = async () => {
    console.log(
      'open panel',
      await w.evaluate(async () => {
        const t = performance.now()
        document.querySelector('.pin:not(.place)').click()
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        return [Math.round(performance.now() - t), !!document.querySelector('.ws-chat')]
      }),
    )
    await sample('panel', 1400)
    await w.keyboard.press('Escape')
  }
  const info = await ready()
  console.log(executablePath, 'ready ms', Date.now() - start, info)
  await sample('empty', 1700)
  await people(1)
  await sample('1 studio')
  await toggle()
  await panel()
  await people(12)
  await sample('12 studio')
  await w.locator('.theme-choice select').selectOption('town:harbor')
  await sample('12 harbor')
  await panel()
  await toggle()
  await sample('after')
  for (let i = 1; i <= 4; i++) await toggle()
  await w.waitForTimeout(4500)
  await sample('after 24 more switches')
} finally {
  await app.close()
  rmSync(dir, { recursive: true, force: true, maxRetries: 5 })
}
