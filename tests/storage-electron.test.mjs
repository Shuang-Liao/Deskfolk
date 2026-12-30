import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { _electron as electron } from 'playwright-core'

// Exercise the real sandboxed preload, IPC sender checks and SQLite without a renderer build.
test('Electron persists data through the sandboxed storage bridge', async (t) => {
  const profile = mkdtempSync(join(tmpdir(), 'deskfolk-electron-storage-'))
  t.after(() => rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 }))
  const main = join(profile, 'fixture.cjs')
  const root = fileURLToPath(new URL('../electron/', import.meta.url))
  writeFileSync(join(profile, 'index.html'), '<!doctype html><title>Storage</title>')
  writeFileSync(
    main,
    `
    const {app,BrowserWindow}=require('electron')
    const {join}=require('node:path')
    const root=${JSON.stringify(root)}
    const {openDatabase}=require(join(root,'database/index.cjs'))
    const {registerIpc}=require(join(root,'ipc/index.cjs'))
    app.whenReady().then(async()=>{
      const home=join(__dirname,'index.html')
      const db=openDatabase(app.getPath('userData'))
      const win=new BrowserWindow({show:false,webPreferences:{
        preload:join(root,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true
      }})
      const unregister=registerIpc(win,home,{},db.storage)
      app.once('will-quit',()=>{unregister();db.close()})
      await win.loadFile(home)
    })
  `,
  )
  async function run(operation) {
    const app = await electron.launch({
      args: ['--user-data-dir=' + profile, main],
      timeout: 15000,
    })
    try {
      const window = await app.firstWindow({ timeout: 10000 })
      await window.waitForURL('**/index.html')
      return await window.evaluate(operation)
    } finally {
      await app.close()
    }
  }
  const initial = await run(async () => {
    const storage = window.studio.storage
    const team = Array.from({ length: 12 }, (_, style) => ({
      name: '员工' + style,
      role: '测试',
      style,
    }))
    const { employees } = await storage.initialize({ team, preferences: {} })
    await storage.updateEmployee(employees[0].id, { name: '新员工', role: '研发', style: 2 })
    await storage.setPreference('live', true)
    const people = team.map(() => ({
      xp: 5,
      skills: [],
      bond: { score: 1, day: 'today', done: ['wave'] },
    }))
    await storage.saveTown({ coins: 55, people, paid: [] })
    return [typeof window.require, typeof storage.saveSession, employees[0].id]
  })
  assert.deepEqual(initial, ['undefined', 'undefined', 1])
  const restored = await run(async () => window.studio.storage.load())
  assert.deepEqual(restored.employees[0], { id: 1, name: '新员工', role: '研发', style: 2 })
  assert.equal(restored.preferences.live, true)
  assert.equal(restored.progress.coins, 55)
  assert.equal(restored.progress.people[0].bond.score, 1)
})
