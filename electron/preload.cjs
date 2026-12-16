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
  getAuthStatus: () => ipcRenderer.invoke('shieldguard:auth-status'),
  runGhostAudit: () => ipcRenderer.invoke('shieldguard:ghost-audit'),
  runSmartAlarmSweep: (prevState, options) =>
    ipcRenderer.invoke('shieldguard:smart-alarm-scan', { prevState, options }),
  selectWatchFolder: () => ipcRenderer.invoke('shieldguard:select-watch-folder'),
  notifySmartAlarm: (payload) => ipcRenderer.invoke('shieldguard:notify-alarm', payload),
  openWindowsSettings: (target) => ipcRenderer.invoke('shieldguard:open-windows-settings', target),
  onHotkeyScan: (callback) => {
    const handler = (_event, origin) => callback(origin);
    ipcRenderer.on('shieldguard:hotkey-scan', handler);
    return () => ipcRenderer.removeListener('shieldguard:hotkey-scan', handler);
  },
});
