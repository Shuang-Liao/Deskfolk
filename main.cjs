const { app, BrowserWindow, Menu, screen, dialog, ipcMain } = require('electron')
const { Studio } = require('./codex/studio.cjs')
const { pathToFileURL } = require('node:url')
const path = require('node:path')
const fs = require('node:fs')
app.setName('PHM AI Studio Community')
// One visible office per Windows profile. Test profiles use separate user-data directories.
if (!app.requestSingleInstanceLock()) app.quit()
else
  app.whenReady().then(() => {
    const version = 'PHM AI Studio ' + app.getVersion() + ' · Electron ' + process.versions.electron
    console.info(version)
    fs.mkdirSync(app.getPath('userData'), { recursive: true })
    fs.appendFileSync(
      path.join(app.getPath('userData'), 'startup.log'),
      new Date().toISOString() + ' ' + version + '\n',
    )
    Menu.setApplicationMenu(null)
    const { width, height } = screen.getPrimaryDisplay().workAreaSize
    const win = new BrowserWindow({
      title: 'PHM AI Studio ' + app.getVersion(),
      width: Math.min(1520, width),
      height: Math.min(950, height),
      minWidth: Math.min(1024, width),
      minHeight: Math.min(680, height),
      backgroundColor: '#102433',
      show: false,
      icon: path.join(__dirname, 'app.ico'),
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
      },
    })
    win.on('page-title-updated', (e) => e.preventDefault())
    app.on('second-instance', () => {
      if (win.isDestroyed()) return
      if (win.isMinimized()) win.restore()
      win.show()
      win.focus()
    })
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    win.webContents.on('will-navigate', (e) => e.preventDefault())
    win.once('ready-to-show', () => win.show())
    const home = path.join(__dirname, 'dist/index.html')
    const studio = new Studio({
      dataDir: app.getPath('userData'),
      watchId: process.argv.find((s) => s.startsWith('--watch-thread='))?.split('=')[1],
      candidates: [],
      publish: (state) => {
        if (!win.isDestroyed()) win.webContents.send('phm:state', state)
      },
      approve: async ({ command, cwd, reason, root, change }) => {
        if (!change && !command) return false
        const { response } = await dialog.showMessageBox(win, {
          type: 'question',
          title: 'PHM AI Studio ' + app.getVersion() + ' · Codex 单次授权',
          message: change ? '允许这次文件操作？' : '允许这次命令执行？',
          detail: [
            'Codex 正在请求额外权限。仅在确认操作和范围后允许，拒绝会取消这次操作。',
            reason,
            cwd,
            root,
            command,
          ]
            .filter(Boolean)
            .join('\n\n'),
          buttons: ['拒绝', '仅本次允许'],
          defaultId: 0,
          cancelId: 0,
        })
        return response === 1
      },
    })
    ipcMain.handle('phm:codex', async (event, op, args) => {
      if (
        event.sender !== win.webContents ||
        event.senderFrame !== win.webContents.mainFrame ||
        event.senderFrame.url !== pathToFileURL(home).href
      )
        throw Error('来源无效')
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
    win.on('close', (e) => {
      if (
        studio.busy &&
        dialog.showMessageBoxSync(win, {
          type: 'warning',
          title: '任务仍在运行',
          message: '关闭工作室可能中断本机任务，已写入的文件不会自动撤销。',
          buttons: ['继续查看', '退出'],
          defaultId: 0,
          cancelId: 0,
        }) === 0
      )
        e.preventDefault()
    })
    win.on('closed', () => {
      studio.stop()
      ipcMain.removeHandler('phm:codex')
    })
    win.loadFile(home)
  })
app.on('window-all-closed', () => app.quit())
