const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('studio', {
  run: (op, data) => ipcRenderer.invoke('phm:codex', op, data),
  listen: (fn) => {
    const handler = (_, state) => fn(state)
    ipcRenderer.on('phm:state', handler)
    return () => ipcRenderer.removeListener('phm:state', handler)
  },
})
