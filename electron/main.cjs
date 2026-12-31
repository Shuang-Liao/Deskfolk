const { app, BrowserWindow, Menu, screen, dialog, safeStorage } = require('electron')
const { Studio } = require('./codex/studio.cjs')
const { openDatabase } = require('./database/index.cjs')
const { registerIpc } = require('./ipc/index.cjs')
const path = require('node:path')
const fs = require('node:fs')
app.setName('Deskfolk')
// One visible office per Windows profile. Test profiles use separate user-data directories.
if (!app.requestSingleInstanceLock()) app.quit()
else
  app
    .whenReady()
    .then(async () => {
      const version = 'Deskfolk ' + app.getVersion() + ' · Electron ' + process.versions.electron
      console.info(version)
      fs.mkdirSync(app.getPath('userData'), { recursive: true })
      fs.appendFileSync(
        path.join(app.getPath('userData'), 'startup.log'),
        new Date().toISOString() + ' ' + version + '\n',
      )
      const database = openDatabase(app.getPath('userData'))
      app.once('will-quit', () => database.close())
      Menu.setApplicationMenu(null)
      const { width, height } = screen.getPrimaryDisplay().workAreaSize
      const win = new BrowserWindow({
        title: 'Deskfolk ' + app.getVersion(),
        width: Math.min(1520, width),
        height: Math.min(950, height),
        minWidth: Math.min(1024, width),
        minHeight: Math.min(680, height),
        backgroundColor: '#102433',
        show: false,
        icon: path.join(__dirname, '..', 'app.ico'),
        webPreferences: {
          preload: path.join(__dirname, 'preload.cjs'),
          backgroundThrottling: app.isPackaged || !process.argv.includes('--deskfolk-test-hidden'),
          additionalArguments: process.argv.includes('--deskfolk-demo') ? ['--deskfolk-demo'] : [],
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
      if (app.isPackaged || !process.argv.includes('--deskfolk-test-hidden'))
        win.once('ready-to-show', () => win.show())
      let home = path.join(__dirname, '..', 'dist/index.html')
      if (!app.isPackaged && process.argv.includes('--deskfolk-dev')) {
        const { createServer } = await import('vite')
        const server = await createServer({
          root: path.join(__dirname, '..'),
          server: { host: '127.0.0.1', port: 0, hmr: false, open: false },
        })
        await server.listen()
        app.once('will-quit', () => server.close())
        home = new URL('http://127.0.0.1:' + server.httpServer.address().port + '/')
      }
      const studio = new Studio({
        sessions: database.sessions,
        watchId: process.argv.find((s) => s.startsWith('--watch-thread='))?.split('=')[1],
        candidates: [],
        publish: (state) => {
          if (!win.isDestroyed()) win.webContents.send('deskfolk:state', state)
        },
        approve: async ({ command, cwd, reason, root, change }) => {
          if (!change && !command) return false
          const { response } = await dialog.showMessageBox(win, {
            type: 'question',
            title: 'Deskfolk ' + app.getVersion() + ' · Codex 单次授权',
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
      const workspace = process.argv.includes('--deskfolk-demo')
        ? null
        : require('./workspace/index.cjs').workspace({
            db: database.db,
            root: app.getPath('userData'),
            ccDirectory:
              !app.isPackaged && process.argv.includes('--deskfolk-test-hidden')
                ? process.env.DESKFOLK_TEST_CC_DIR
                : undefined,
            storage: safeStorage,
            publish: (event) => {
              if (!win.isDestroyed()) win.webContents.send('deskfolk:workspace:event', event)
            },
            pick: async () => {
              const r = await dialog.showOpenDialog(win, { properties: ['openDirectory'] })
              return r.canceled ? null : r.filePaths[0]
            },
            confirm: async (message, detail) => {
              if (win.isDestroyed()) return false
              const result = await dialog.showMessageBox(win, {
                type: 'question',
                message,
                detail,
                buttons: ['取消', '仅本次允许'],
                defaultId: 0,
                cancelId: 0,
              })
              return result.response === 1
            },
          })
      const unregister = registerIpc(win, home, studio, database.storage, workspace)
      win.on('close', (e) => {
        if (
          (studio.busy || workspace?.busy) &&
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
        workspace?.close()
        studio.stop()
        unregister()
      })
      return home instanceof URL ? win.loadURL(home.href) : win.loadFile(home)
    })
    .catch((error) => {
      if (!app.isPackaged && process.argv.includes('--deskfolk-dev')) {
        console.error(error)
        app.exit(1)
        return
      }
      dialog.showErrorBox('工作室启动失败', '请检查本机数据库和旧配置文件。\n' + error.message)
      app.quit()
    })
app.on('window-all-closed', () => app.quit())
