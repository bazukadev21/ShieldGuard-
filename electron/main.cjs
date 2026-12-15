const {
  app,
  BrowserWindow,
  desktopCapturer,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  screen,
  session,
  shell,
  Tray,
} = require('electron');
const fs = require('fs');
const path = require('path');

const APP_ID = 'com.forgestudio.shieldguardai';
const GEMINI_MODEL = 'gemini-3.5-flash-lite';

let mainWindow = null;
let tray = null;
let isQuitting = false;

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
  process.exit(0);
}

if (process.platform === 'win32') {
  app.setAppUserModelId(APP_ID);
}

app.on('second-instance', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (!mainWindow.isVisible()) mainWindow.show();
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

function getConfigPath() {
  const dir = path.join(app.getPath('appData'), 'ShieldGuardAI');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return path.join(dir, 'config.json');
}

function readConfig() {
  const filePath = getConfigPath();
  const defaults = { apiKey: '', autoShield: false, autoLaunch: false };
  if (!fs.existsSync(filePath)) return defaults;
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    return {
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '',
      autoShield: Boolean(parsed.autoShield),
      autoLaunch: Boolean(parsed.autoLaunch),
    };
  } catch {
    return defaults;
  }
}

function syncWindowsAutoLaunch(enabled) {
  if (process.platform !== 'win32' || !app.isPackaged) return;
  try {
    app.setLoginItemSettings({
      openAtLogin: Boolean(enabled),
      args: ['--hidden'],
    });
  } catch {
    // Ignore restricted policy environments
  }
}

function writeConfig(nextConfig) {
  const filePath = getConfigPath();
  const current = readConfig();
  const merged = {
    apiKey:
      typeof nextConfig?.apiKey === 'string' ? nextConfig.apiKey.trim() : current.apiKey,
    autoShield:
      typeof nextConfig?.autoShield === 'boolean'
        ? nextConfig.autoShield
        : current.autoShield,
    autoLaunch:
      typeof nextConfig?.autoLaunch === 'boolean'
        ? nextConfig.autoLaunch
        : current.autoLaunch,
  };
  fs.writeFileSync(filePath, JSON.stringify(merged, null, 2), 'utf-8');
  if (typeof nextConfig?.autoLaunch === 'boolean') {
    syncWindowsAutoLaunch(merged.autoLaunch);
  }
  return merged;
}

function getIconPath(preferPng = false) {
  const icoPath = path.join(__dirname, '..', 'build', 'icon.ico');
  const pngPath = path.join(__dirname, '..', 'build', 'icon.png');
  const publicPng = path.join(__dirname, '..', 'public', 'icon.png');
  if (!preferPng && process.platform === 'win32' && fs.existsSync(icoPath)) return icoPath;
  if (fs.existsSync(pngPath)) return pngPath;
  if (fs.existsSync(publicPng)) return publicPng;
  return undefined;
}

function loadNativeIcon(preferPng = false) {
  const iconPath = getIconPath(preferPng);
  if (!iconPath) return undefined;
  const img = nativeImage.createFromPath(iconPath);
  return img.isEmpty() ? iconPath : img;
}

function mapElectronGeminiError(err) {
  const message = err instanceof Error ? err.message : String(err);
  const lower = message.toLowerCase();
  if (lower.includes('api_key') || lower.includes('api key') || lower.includes('permission_denied')) {
    return new Error('API_KEY_INVALID');
  }
  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return new Error('QUOTA_EXCEEDED');
  }
  if (lower.includes('fetch') || lower.includes('network') || lower.includes('enotfound')) {
    return new Error('NETWORK_ERROR');
  }
  return err instanceof Error ? err : new Error(message);
}

function createWindow() {
  const windowIcon = loadNativeIcon(false);
  const startHidden = process.argv.includes('--hidden');

  mainWindow = new BrowserWindow({
    width: 1220,
    height: 820,
    minWidth: 940,
    minHeight: 680,
    show: !startHidden,
    backgroundColor: '#030816',
    title: 'ShieldGuard AI — Forge Studio',
    icon: windowIcon,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  if (windowIcon && typeof windowIcon !== 'string') {
    mainWindow.setIcon(windowIcon);
  }

  // Open external links safely in default Windows browser rather than spawning child windows
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (typeof url === 'string' && (url.startsWith('https://') || url.startsWith('http://'))) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const devUrl = process.env.ELECTRON_DEV_URL;
    const isAllowedDev = devUrl && url.startsWith(devUrl);
    const isLocalFile = url.startsWith('file://');
    if (!isAllowedDev && !isLocalFile) {
      event.preventDefault();
      if (url.startsWith('https://') || url.startsWith('http://')) {
        void shell.openExternal(url);
      }
    }
  });

  // Enable native Windows screen capture permissions via desktopCapturer / getDisplayMedia
  session.defaultSession.setDisplayMediaRequestHandler(
    (_request, callback) => {
      desktopCapturer
        .getSources({ types: ['screen', 'window'] })
        .then((sources) => {
          if (sources.length > 0) {
            callback({ video: sources[0] });
          } else {
            callback({});
          }
        })
        .catch(() => callback({}));
    },
    { useSystemPicker: false }
  );

  session.defaultSession.setPermissionCheckHandler((_webContents, permission) => {
    return permission === 'display-capture' || permission === 'media';
  });

  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(permission === 'display-capture' || permission === 'media');
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  const devUrl = process.env.ELECTRON_DEV_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

function createTray() {
  const trayIcon = loadNativeIcon(true);
  if (!trayIcon) return;

  tray = new Tray(trayIcon);
  tray.setToolTip('ShieldGuard AI — Protección Activa (Forge Studio)');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Abrir ShieldGuard AI',
      click: () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    {
      label: 'Analizar Pantalla Ahora (Ctrl+Shift+S)',
      click: () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('shieldguard:hotkey-scan', 'Bandeja de Windows');
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Salir',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('double-click', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function registerShortcuts() {
  try {
    globalShortcut.register('CommandOrControl+Shift+S', () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('shieldguard:hotkey-scan', 'Atajo Ctrl+Shift+S');
      }
    });
  } catch {
    // Ignore shortcut registration collision with external OS utilities
  }
}

function registerIpcHandlers() {
  ipcMain.handle('shieldguard:capture-screen', async () => {
    const primaryDisplay = screen.getPrimaryDisplay();
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 1920, height: 1080 },
    });

    if (!sources.length) {
      throw new Error('No se encontraron pantallas disponibles para capturar.');
    }

    const primary =
      sources.find((s) => String(s.display_id) === String(primaryDisplay.id)) || sources[0];
    const jpegBuffer = primary.thumbnail.toJPEG(88);
    return {
      imageBase64: jpegBuffer.toString('base64'),
      mimeType: 'image/jpeg',
      sourceName: primary.name || 'Pantalla Principal',
    };
  });

  ipcMain.handle('shieldguard:list-sources', async () => {
    const sources = await desktopCapturer.getSources({
      types: ['window', 'screen'],
      thumbnailSize: { width: 1, height: 1 },
    });
    return sources.map((s) => ({
      id: s.id,
      name: s.name,
    }));
  });

  ipcMain.handle('shieldguard:get-config', () => {
    return readConfig();
  });

  ipcMain.handle('shieldguard:save-config', (_event, nextConfig) => {
    return writeConfig(nextConfig);
  });

  ipcMain.handle('shieldguard:open-external', async (_event, url) => {
    if (typeof url === 'string' && (url.startsWith('https://') || url.startsWith('http://'))) {
      await shell.openExternal(url);
      return true;
    }
    return false;
  });

  ipcMain.on('shieldguard:focus-alert', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (!mainWindow.isVisible()) {
        mainWindow.show();
      }
      if (mainWindow.isMinimized()) {
        mainWindow.restore();
      }
      mainWindow.setAlwaysOnTop(true, 'floating');
      mainWindow.focus();
      setTimeout(() => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.setAlwaysOnTop(false);
        }
      }, 2500);
    }
  });

  ipcMain.on('shieldguard:hide-to-tray', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.hide();
    }
  });

  ipcMain.on('shieldguard:minimize-window', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.minimize();
    }
  });

  ipcMain.on('shieldguard:toggle-maximize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMaximized()) {
        mainWindow.unmaximize();
      } else {
        mainWindow.maximize();
      }
    }
  });

  ipcMain.handle('shieldguard:analyze-image', async (_event, payload) => {
    const cfg = readConfig();
    const apiKey = cfg.apiKey || process.env.GEMINI_API_KEY || '';
    if (!apiKey) {
      throw new Error('API_KEY_MISSING');
    }

    try {
      const { GoogleGenAI, Type } = await import('@google/genai');
      const ai = new GoogleGenAI({ apiKey });

      const cleanBase64 = String(payload?.imageBase64 || '').replace(
        /^data:image\/\w+;base64,/,
        ''
      );

      const systemInstruction =
        'Eres ShieldGuard AI, analista experto en ciberseguridad para Windows 10/11. Analiza la pantalla en busca de phishing, URLs falsas, suplantación de identidad o ingeniería social. Responde en español claro.';

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: payload?.mimeType || 'image/jpeg',
                data: cleanBase64,
              },
            },
            {
              text: `Analiza esta captura (${payload?.contextNote || 'Escritorio Windows'}) buscando estafas o phishing.`,
            },
          ],
        },
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              nivel_riesgo: { type: Type.STRING, enum: ['SEGURO', 'SOSPECHOSO', 'PELIGRO'] },
              confianza: { type: Type.INTEGER },
              titulo: { type: Type.STRING },
              detalles: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['nivel_riesgo', 'confianza', 'titulo', 'detalles'],
          },
        },
      });

      return JSON.parse((response.text || '{}').trim());
    } catch (err) {
      throw mapElectronGeminiError(err);
    }
  });

  ipcMain.handle('shieldguard:analyze-text', async (_event, payload) => {
    const cfg = readConfig();
    const apiKey = cfg.apiKey || process.env.GEMINI_API_KEY || '';
    if (!apiKey) {
      throw new Error('API_KEY_MISSING');
    }

    try {
      const { GoogleGenAI, Type } = await import('@google/genai');
      const ai = new GoogleGenAI({ apiKey });
      const content = String(payload?.content || '').trim().slice(0, 4000);

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `Analiza la siguiente URL, correo o mensaje en busca de phishing, suplantación o ingeniería social:\n\n${content}`,
        config: {
          systemInstruction:
            'Eres ShieldGuard AI, analista experto en ciberseguridad para Windows 10/11. Responde en español claro.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              nivel_riesgo: { type: Type.STRING, enum: ['SEGURO', 'SOSPECHOSO', 'PELIGRO'] },
              confianza: { type: Type.INTEGER },
              titulo: { type: Type.STRING },
              detalles: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['nivel_riesgo', 'confianza', 'titulo', 'detalles'],
          },
        },
      });

      return JSON.parse((response.text || '{}').trim());
    } catch (err) {
      throw mapElectronGeminiError(err);
    }
  });

  ipcMain.handle('shieldguard:chat', async (_event, payload) => {
    const cfg = readConfig();
    const apiKey = cfg.apiKey || process.env.GEMINI_API_KEY || '';
    if (!apiKey) {
      throw new Error('API_KEY_MISSING');
    }

    try {
      const { GoogleGenAI } = await import('@google/genai');
      const ai = new GoogleGenAI({ apiKey });
      const message = String(payload?.message || '').trim().slice(0, 3000);
      const history = Array.isArray(payload?.history) ? payload.history.slice(-10) : [];

      const contents = [
        ...history
          .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && m.text)
          .map((m) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: String(m.text).trim().slice(0, 2000) }],
          })),
        {
          role: 'user',
          parts: [{ text: message }],
        },
      ];

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents,
        config: {
          systemInstruction:
            'Eres ShieldBot AI, asistente experto en ciberseguridad de ShieldGuard AI para Windows 10/11. Responde siempre en español claro, cercano y accionable.',
        },
      });

      return { reply: (response.text || '').trim() };
    } catch (err) {
      throw mapElectronGeminiError(err);
    }
  });
}

app.whenReady().then(() => {
  registerIpcHandlers();
  createWindow();
  createTray();
  registerShortcuts();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    } else if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
    }
  });
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  if (tray && !tray.isDestroyed()) {
    tray.destroy();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && isQuitting) {
    app.quit();
  }
});
