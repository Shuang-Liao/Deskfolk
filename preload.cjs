const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('studio', {
  run: (op, data) => ipcRenderer.invoke('deskfolk:codex', op, data),
  listen: (fn) => {
    const handler = (_, state) => fn(state)
    ipcRenderer.on('deskfolk:state', handler)
    return () => ipcRenderer.removeListener('deskfolk:state', handler)
  },
})
