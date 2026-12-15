const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('shieldGuardElectron', {
  isElectron: true,
  platform: process.platform,
  captureScreen: () => ipcRenderer.invoke('shieldguard:capture-screen'),
  listDesktopSources: () => ipcRenderer.invoke('shieldguard:list-sources'),
  analyzeDesktopImage: (payload) => ipcRenderer.invoke('shieldguard:analyze-image', payload),
  analyzeDesktopText: (payload) => ipcRenderer.invoke('shieldguard:analyze-text', payload),
  chatWithAssistant: (payload) => ipcRenderer.invoke('shieldguard:chat', payload),
  getDesktopConfig: () => ipcRenderer.invoke('shieldguard:get-config'),
  saveDesktopConfig: (config) => ipcRenderer.invoke('shieldguard:save-config', config),
  showAlertWindowFocus: () => ipcRenderer.send('shieldguard:focus-alert'),
  hideToTray: () => ipcRenderer.send('shieldguard:hide-to-tray'),
  minimizeWindow: () => ipcRenderer.send('shieldguard:minimize-window'),
  toggleMaximizeWindow: () => ipcRenderer.send('shieldguard:toggle-maximize'),
  openExternalUrl: (url) => ipcRenderer.invoke('shieldguard:open-external', url),
  onHotkeyScan: (callback) => {
    const handler = (_event, origin) => callback(origin);
    ipcRenderer.on('shieldguard:hotkey-scan', handler);
    return () => ipcRenderer.removeListener('shieldguard:hotkey-scan', handler);
  },
});
