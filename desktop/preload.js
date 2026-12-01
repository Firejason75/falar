// Tells the page it's running as the Falar PC app, and gives it the log and updater.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('falarDesktop', {
  version: ipcRenderer.sendSync('falar:version'),
  openExternal: (url) => ipcRenderer.send('falar:open', url),
  log: (level, msg) => ipcRenderer.send('falar:log', level, String(msg)),
  readLog: () => ipcRenderer.invoke('falar:log-read'),
  clearLog: () => ipcRenderer.invoke('falar:log-clear'),
  openLogFolder: () => ipcRenderer.invoke('falar:log-open'),
  update: {
    state: () => ipcRenderer.invoke('falar:update-state'),
    check: () => ipcRenderer.invoke('falar:update-check'),
    download: () => ipcRenderer.invoke('falar:update-download'),
    install: () => ipcRenderer.invoke('falar:update-install'),
    onState: (cb) => ipcRenderer.on('falar:update-state', (e, s) => cb(s))
  }
});
