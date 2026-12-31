const { themeRepository } = require('../themes.cjs')
const path = require('node:path')
const { ipcMain, dialog, app, shell } = require('electron')
const { pathToFileURL } = require('node:url')

function registerIpc(win, home, studio, storage, workspace) {
  const channels = []
  function handle(channel, handler) {
    channels.push(channel)
    ipcMain.handle(channel, (event, ...args) => {
      if (
        event.sender !== win.webContents ||
        event.senderFrame !== win.webContents.mainFrame ||
        event.senderFrame?.url !== (home instanceof URL ? home.href : pathToFileURL(home).href)
      )
        throw Error('来源无效')
      return handler(...args)
    })
  }
  if (workspace) {
    handle('deskfolk:workspace', async (op, data) => {
      try {
        return { value: await workspace.dispatch(op, data) }
      } catch (e) {
        return { error: e.message || '操作失败' }
      }
    })
    return () => {
      for (const channel of channels) ipcMain.removeHandler(channel)
    }
  }
  const themes = themeRepository(
    path.join(app.getPath('userData'), 'themes'),
    home instanceof URL
      ? path.resolve(__dirname, '../../themes')
      : path.join(path.dirname(home), 'themes'),
  )
  handle('deskfolk:themes:list', themes.list)
  handle('deskfolk:themes:images', themes.images)
  handle('deskfolk:themes:create', themes.create)
  handle('deskfolk:themes:open', async () => shell.openPath(await themes.open()))
  handle('deskfolk:storage:load', storage.load)
  handle('deskfolk:storage:saveTown', storage.saveTown)
  handle('deskfolk:storage:initialize', storage.initialize)
  handle('deskfolk:storage:updateEmployee', storage.updateEmployee)
  handle('deskfolk:storage:setPreference', storage.setPreference)
  handle('deskfolk:codex', async (op, args) => {
    try {
      if (op === 'choose') {
        const pick = await dialog.showOpenDialog(win, {
          title: '选择包含 AGENTS.md 的项目目录',
          properties: ['openDirectory'],
        })
        if (!pick.canceled && !studio.lock) await studio.choose(pick.filePaths[0])
        return studio.state
      }
      return await studio.dispatch(op, args)
    } catch (e) {
      return { ...studio.state, error: e.message }
    }
  })

  return () => {
    for (const channel of channels) ipcMain.removeHandler(channel)
  }
}
module.exports = { registerIpc }
