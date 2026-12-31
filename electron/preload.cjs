const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('studio', {
  themes: {
    list: () => ipcRenderer.invoke('deskfolk:themes:list'),
    images: (id) => ipcRenderer.invoke('deskfolk:themes:images', id),
    create: (base, player) => ipcRenderer.invoke('deskfolk:themes:create', base, player),
    open: () => ipcRenderer.invoke('deskfolk:themes:open'),
  },
  storage: {
    load: () => ipcRenderer.invoke('deskfolk:storage:load'),
    initialize: (seed) => ipcRenderer.invoke('deskfolk:storage:initialize', seed),
    updateEmployee: (id, person) =>
      ipcRenderer.invoke('deskfolk:storage:updateEmployee', id, person),
    saveTown: (progress) => ipcRenderer.invoke('deskfolk:storage:saveTown', progress),
    setPreference: (key, value) => ipcRenderer.invoke('deskfolk:storage:setPreference', key, value),
  },
  run: (op, data) => ipcRenderer.invoke('deskfolk:codex', op, data),
  listen: (fn) => {
    const handler = (_, state) => fn(state)
    ipcRenderer.on('deskfolk:state', handler)
    return () => ipcRenderer.removeListener('deskfolk:state', handler)
  },
})
