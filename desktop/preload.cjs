const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('daylightDesktop', {
  isDesktop: true,
  openTimer: config => ipcRenderer.invoke('timer:open', config),
  getTimerConfig: () => ipcRenderer.invoke('timer:get-config'),
  setAlwaysOnTop: enabled => ipcRenderer.invoke('timer:set-top', Boolean(enabled)),
  setOpacity: opacity => ipcRenderer.invoke('timer:set-opacity', Number(opacity)),
  closeTimer: () => ipcRenderer.invoke('timer:close'),
  onTimerConfig: callback => {
    const handler = (_event, config) => callback(config);
    ipcRenderer.on('timer:config', handler);
    return () => ipcRenderer.removeListener('timer:config', handler);
  }
});
