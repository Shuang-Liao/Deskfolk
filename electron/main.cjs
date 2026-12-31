const { app, BrowserWindow, Menu, screen, dialog, safeStorage, Tray } = require('electron')
const { Studio } = require('./codex/studio.cjs')
const { openDatabase } = require('./database/index.cjs')
const { registerIpc } = require('./ipc/index.cjs')
const path = require('node:path')
const fs = require('node:fs')
app.setName('Deskfolk')
// One visible office per Windows profile. Test profiles use separate user-data directories.
const background = process.argv.includes('--studio-mcp-background')
const testing = !app.isPackaged && process.argv.includes('--deskfolk-test-hidden')
if (!app.requestSingleInstanceLock({ background })) app.quit()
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
          nodeIntegration: false,
          contextIsolation: true,
          sandbox: true,
        },
      })
      win.on('page-title-updated', (e) => e.preventDefault())
      const reveal = () => {
        if (win.isDestroyed()) return
        if (win.isMinimized()) win.restore()
        win.show()
        win.focus()
      }
      app.on('second-instance', (_, argv, cwd, data) => {
        if (!data?.background) reveal()
      })
      win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
      win.webContents.on('will-navigate', (e) => e.preventDefault())
      if (!testing && !background) win.once('ready-to-show', reveal)
      let quitting = false,
        tray,
        closePipe,
        lastCount = 0
      let pipeState = '未配对'
      const openTasks = () => {
        reveal()
        if (!win.isDestroyed())
          win.webContents.send('deskfolk:workspace:event', { openTasks: true })
      }
      if (!testing) {
        tray = new Tray(path.join(__dirname, '..', 'app.ico'))
        tray.setToolTip('Deskfolk · AI Studio')
        tray.on('double-click', reveal)
        tray.setContextMenu(
          Menu.buildFromTemplate([
            { label: '打开 Studio', click: reveal },
            { label: '团队任务', click: openTasks },
            { type: 'separator' },
            { label: '退出 Studio', click: () => app.quit() },
          ]),
        )
      }
      app.on('before-quit', () => {
        quitting = true
      })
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
      const workspace = require('./workspace/index.cjs').workspace({
        db: database.db,
        root: app.getPath('userData'),
        ccDirectory:
          !app.isPackaged && process.argv.includes('--deskfolk-test-hidden')
            ? process.env.DESKFOLK_TEST_CC_DIR
            : undefined,
        storage: safeStorage,
        publish: (event) => {
          if (event.toolPrompt && event.team && !testing && !win.isVisible()) reveal()
          if (event.team && tray) {
            const count = database.db
              .prepare(
                "SELECT COUNT(*) n FROM team_tasks WHERE state IN ('pending_approval','review','interrupted','blocked','install_failed')",
              )
              .get().n
            tray.setToolTip('Deskfolk · AI Studio' + (count ? ' · ' + count + ' 项待处理' : ''))
            if (count > lastCount && !win.isVisible() && tray.displayBalloon)
              tray.displayBalloon({
                title: 'Studio 团队任务',
                content: count + ' 项待处理，点击查看',
              })
            lastCount = count
          }
          if (!win.isDestroyed()) win.webContents.send('deskfolk:workspace:event', event)
        },
        pick: async (multiple = false) => {
          const r = await dialog.showOpenDialog(win, {
            properties: multiple ? ['openDirectory', 'multiSelections'] : ['openDirectory'],
          })
          return r.canceled ? null : multiple ? r.filePaths : r.filePaths[0]
        },
        confirm: async (message, detail) => {
          if (win.isDestroyed()) return false
          if (!testing && !win.isVisible()) reveal()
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
      tray?.on('balloon-click', openTasks)
      const startPipe = () => {
        closePipe?.()
        pipeState = '启动中'
        closePipe = require('./team/transport.cjs').listen(
          app.getPath('userData'),
          workspace.callTeam,
          (s) => {
            pipeState = s
            if (!win.isDestroyed()) win.webContents.send('deskfolk:workspace:event', { team: true })
          },
        )
      }
      if (
        !testing &&
        database.db.prepare('SELECT id FROM mcp_clients WHERE revoked IS NULL LIMIT 1').get()
      )
        startPipe()
      const unregister = registerIpc(win, home, studio, database.storage, {
        ...workspace,
        async dispatch(op, d) {
          if (op === 'teamRestart') {
            startPipe()
            return
          }
          const result = await workspace.dispatch(op, d)
          if (op === 'teamOutput' && d.reveal) {
            require('electron').shell.showItemInFolder(result.target)
            return
          }
          if (op === 'teamDashboard') return { ...result, pipeState }
          if (op === 'teamPair') {
            if (pipeState !== '在线') startPipe()
            const bridge = app.isPackaged
              ? path.join(process.resourcesPath, 'mcp', 'server.cjs')
              : path.join(app.getAppPath(), 'mcp', 'server.cjs')
            const params = app.isPackaged
              ? []
              : [
                  app.getAppPath(),
                  ...(process.argv.includes('--deskfolk-dev') ? ['--deskfolk-dev'] : []),
                ]
            return require('../mcp/config.cjs').formats({
              command: process.execPath,
              args: [bridge, app.getPath('userData'), process.execPath, ...params],
              env: { ELECTRON_RUN_AS_NODE: '1', STUDIO_MCP_TOKEN: result.token },
            })
          }
          return result
        },
      })
      win.on('close', (e) => {
        if (!testing && !quitting) {
          e.preventDefault()
          win.hide()
          return
        }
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
        ) {
          quitting = false
          e.preventDefault()
        }
      })
      win.on('closed', () => {
        closePipe?.()
        tray?.destroy()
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
