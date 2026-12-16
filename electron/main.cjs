const {
  app,
  BrowserWindow,
  desktopCapturer,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  Notification,
  screen,
  session,
  shell,
  Tray,
} = require('electron');
const fs = require('fs');
const http = require('http');
const path = require('path');
const {
  getAllowlistedWindowsSettingsUri,
  runGhostPrivacyAudit,
  runSmartAlarmSweep,
} = require('./windowsMonitor.cjs');

const APP_ID = 'com.forgestudio.shieldguardai';
const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const ELECTRON_LOOPBACK_PORT = 38471;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

let mainWindow = null;
let tray = null;
let isQuitting = false;
let localStaticServer = null;
let localAppOrigin = '';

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

function isSafeExternalHttpUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.length === 0 || rawUrl.length > 2048) {
    return false;
  }
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isTrustedRendererOrigin(url) {
  if (typeof url !== 'string' || !url) return false;
  const devUrl = process.env.ELECTRON_DEV_URL;
  if (devUrl && url.startsWith(devUrl)) return true;
  if (localAppOrigin && url.startsWith(localAppOrigin)) return true;
  return url.startsWith('file://');
}

function startPackagedRendererServer(distDir) {
  return new Promise((resolve, reject) => {
    if (localStaticServer && localAppOrigin) {
      resolve(localAppOrigin);
      return;
    }

    const resolvedDist = path.resolve(distDir);
    const server = http.createServer((req, res) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405);
        res.end();
        return;
      }

      const rawPath = (req.url || '/').split('?')[0];
      let decodedPath = '/';
      try {
        decodedPath = decodeURIComponent(rawPath);
      } catch {
        res.writeHead(400);
        res.end();
        return;
      }

      const relativePath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
      let candidate = path.resolve(resolvedDist, relativePath);
      if (!candidate.startsWith(resolvedDist + path.sep) && candidate !== resolvedDist) {
        res.writeHead(403);
        res.end();
        return;
      }

      if (!fs.existsSync(candidate) || fs.statSync(candidate).isDirectory()) {
        candidate = path.join(resolvedDist, 'index.html');
      }

      const ext = path.extname(candidate).toLowerCase();
      res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      fs.createReadStream(candidate)
        .on('error', () => {
          if (!res.headersSent) res.writeHead(500);
          res.end();
        })
        .pipe(res);
    });

    const listenOnPort = (port) => {
      server.once('error', (err) => {
        if (err && err.code === 'EADDRINUSE' && port !== 0) {
          listenOnPort(0);
        } else {
          reject(err);
        }
      });
      server.listen(port, '127.0.0.1', () => {
        const addr = server.address();
        const boundPort = typeof addr === 'object' && addr ? addr.port : ELECTRON_LOOPBACK_PORT;
        localStaticServer = server;
        localAppOrigin = `http://localhost:${boundPort}`;
        resolve(localAppOrigin);
      });
    };

    listenOnPort(ELECTRON_LOOPBACK_PORT);
  });
}

function writeConfig(nextConfig) {
  const filePath = getConfigPath();
  const current = readConfig();
  const merged = {
    apiKey:
      typeof nextConfig?.apiKey === 'string'
        ? nextConfig.apiKey.trim().slice(0, 512)
        : current.apiKey,
    autoShield:
      typeof nextConfig?.autoShield === 'boolean'
        ? nextConfig.autoShield
        : current.autoShield,
    autoLaunch:
      typeof nextConfig?.autoLaunch === 'boolean'
        ? nextConfig.autoLaunch
        : current.autoLaunch,
  };
  fs.writeFileSync(filePath, JSON.stringify(merged, null, 2), {
    encoding: 'utf-8',
    mode: 0o600,
  });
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
      sandbox: true,
    },
  });

  if (windowIcon && typeof windowIcon !== 'string') {
    mainWindow.setIcon(windowIcon);
  }

  // Open external links safely in default Windows browser, while allowing Firebase + Microsoft OAuth popups
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      const host = parsed.hostname.toLowerCase();
      const isAuthPopup =
        parsed.protocol === 'https:' &&
        (host === 'resonant-nebula-tpz3c.firebaseapp.com' ||
          host === 'login.microsoftonline.com' ||
          host.endsWith('.microsoftonline.com') ||
          host === 'login.live.com' ||
          host === 'account.live.com' ||
          host === 'login.microsoft.com' ||
          host.endsWith('.msauth.net') ||
          host === 'github.com');
      if (isAuthPopup) {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            width: 540,
            height: 680,
            title: 'Iniciar sesión — ShieldGuard AI',
            autoHideMenuBar: true,
            webPreferences: {
              contextIsolation: true,
              nodeIntegration: false,
              sandbox: true,
            },
          },
        };
      }
    } catch {
      // Fall through to safe deny
    }
    if (isSafeExternalHttpUrl(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!isTrustedRendererOrigin(url)) {
      event.preventDefault();
      if (isSafeExternalHttpUrl(url)) {
        void shell.openExternal(url);
      }
    }
  });

  // Enable native Windows screen capture permissions via desktopCapturer / getDisplayMedia
  session.defaultSession.setDisplayMediaRequestHandler(
    (request, callback) => {
      if (!isTrustedRendererOrigin(request.frame?.url || '')) {
        callback({});
        return;
      }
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

  session.defaultSession.setPermissionCheckHandler((webContents, permission) => {
    const url = webContents ? webContents.getURL() : '';
    if (!isTrustedRendererOrigin(url)) return false;
    return permission === 'display-capture' || permission === 'media';
  });

  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    const url = webContents ? webContents.getURL() : '';
    if (!isTrustedRendererOrigin(url)) {
      callback(false);
      return;
    }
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
    const distDir = path.join(__dirname, '..', 'dist');
    startPackagedRendererServer(distDir)
      .then((origin) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          void mainWindow.loadURL(origin);
        }
      })
      .catch(() => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          void mainWindow.loadFile(path.join(distDir, 'index.html'));
        }
      });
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
    if (!nextConfig || typeof nextConfig !== 'object' || Array.isArray(nextConfig)) {
      throw new Error('INVALID_CONFIG_PAYLOAD');
    }
    return writeConfig(nextConfig);
  });

  ipcMain.handle('shieldguard:open-external', async (_event, url) => {
    if (isSafeExternalHttpUrl(url)) {
      await shell.openExternal(url);
      return true;
    }
    return false;
  });

  ipcMain.handle('shieldguard:auth-status', async () => {
    try {
      const cfgPath = path.join(__dirname, '..', 'firebase-applet-config.json');
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
      const apiKey = typeof cfg?.apiKey === 'string' ? cfg.apiKey : '';
      const authDomain = typeof cfg?.authDomain === 'string' ? cfg.authDomain : 'localhost';
      const checkedAt = new Date().toISOString();
      if (!apiKey) {
        return {
          checkedAt,
          authorizedDomains: [],
          emailEnabled: false,
          microsoftEnabled: false,
          githubEnabled: false,
        };
      }
      const continueUri = `https://${authDomain}/__/auth/handler`;
      const [projRes, emailRes, msRes, ghRes] = await Promise.all([
        fetch(`https://identitytoolkit.googleapis.com/v1/projects?key=${encodeURIComponent(apiKey)}`).catch(() => null),
        fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: 'probe@shieldguard.invalid',
              password: 'probe-invalid-password-123',
              returnSecureToken: false,
            }),
          },
        ).catch(() => null),
        fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:createAuthUri?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              identifier: 'probe@shieldguard.invalid',
              providerId: 'microsoft.com',
              continueUri,
            }),
          },
        ).catch(() => null),
        fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:createAuthUri?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              identifier: 'probe@shieldguard.invalid',
              providerId: 'github.com',
              continueUri,
            }),
          },
        ).catch(() => null),
      ]);

      let authorizedDomains = [];
      if (projRes && projRes.ok) {
        const projJson = await projRes.json().catch(() => ({}));
        if (Array.isArray(projJson?.authorizedDomains)) {
          authorizedDomains = projJson.authorizedDomains.filter((d) => typeof d === 'string');
        }
      }
      let emailEnabled = false;
      if (emailRes) {
        const emailJson = await emailRes.json().catch(() => ({}));
        const msg = String(emailJson?.error?.message || '').toUpperCase();
        emailEnabled =
          emailRes.ok ||
          msg.includes('INVALID_LOGIN_CREDENTIALS') ||
          msg.includes('EMAIL_NOT_FOUND') ||
          msg.includes('INVALID_PASSWORD') ||
          msg.includes('USER_DISABLED');
      }
      return {
        checkedAt,
        authorizedDomains,
        emailEnabled,
        microsoftEnabled: Boolean(msRes && msRes.ok),
        githubEnabled: Boolean(ghRes && ghRes.ok),
      };
    } catch {
      return {
        checkedAt: new Date().toISOString(),
        authorizedDomains: [],
        emailEnabled: false,
        microsoftEnabled: false,
        githubEnabled: false,
      };
    }
  });

  ipcMain.handle('shieldguard:ghost-audit', async () => {
    return runGhostPrivacyAudit();
  });

  ipcMain.handle('shieldguard:smart-alarm-scan', async (_event, payload) => {
    const prevState =
      payload && typeof payload === 'object' && payload.prevState && typeof payload.prevState === 'object'
        ? payload.prevState
        : {};
    const options =
      payload && typeof payload === 'object' && payload.options && typeof payload.options === 'object'
        ? payload.options
        : {};
    return runSmartAlarmSweep(prevState, options);
  });

  ipcMain.handle('shieldguard:select-watch-folder', async () => {
    if (!mainWindow || mainWindow.isDestroyed()) return null;
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Seleccionar carpeta para vigilancia periódica — ShieldGuard AI',
      properties: ['openDirectory'],
    });
    if (res.canceled || !Array.isArray(res.filePaths) || res.filePaths.length === 0) {
      return null;
    }
    return res.filePaths[0];
  });

  ipcMain.handle('shieldguard:notify-alarm', (_event, payload) => {
    if (!Notification.isSupported()) return false;
    if (!payload || typeof payload !== 'object') return false;
    const title = String(payload.title || 'ShieldGuard Smart Alarm').slice(0, 120);
    const body = String(payload.body || 'Se detectó un evento que requiere tu atención.').slice(0, 260);
    const icon = loadNativeIcon(true);
    try {
      const notif = new Notification({
        title,
        body,
        icon,
        urgency: payload.priority === 'CRÍTICA' ? 'critical' : 'normal',
      });
      notif.on('click', () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          if (!mainWindow.isVisible()) mainWindow.show();
          if (mainWindow.isMinimized()) mainWindow.restore();
          mainWindow.focus();
        }
      });
      notif.show();
      return true;
    } catch {
      return false;
    }
  });

  ipcMain.handle('shieldguard:open-windows-settings', async (_event, target) => {
    const uri = getAllowlistedWindowsSettingsUri(target);
    if (!uri) return false;
    try {
      await shell.openExternal(uri);
      return true;
    } catch {
      return false;
    }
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
    if (!payload || typeof payload !== 'object') {
      throw new Error('INVALID_IMAGE_PAYLOAD');
    }

    const rawBase64 = typeof payload.imageBase64 === 'string' ? payload.imageBase64 : '';
    const cleanBase64 = rawBase64.replace(/^data:image\/\w+;base64,/, '');
    if (!cleanBase64 || cleanBase64.length > 14_000_000) {
      throw new Error('INVALID_IMAGE_PAYLOAD');
    }
    const allowedMimes = new Set(['image/png', 'image/jpeg', 'image/webp']);
    const mimeType = allowedMimes.has(payload.mimeType) ? payload.mimeType : 'image/jpeg';

    try {
      const { GoogleGenAI, Type } = await import('@google/genai');
      const ai = new GoogleGenAI({ apiKey });

      const systemInstruction =
        'Eres ShieldGuard AI, analista experto en ciberseguridad para Windows 10/11. Analiza la pantalla en busca de phishing, URLs falsas, suplantación de identidad o ingeniería social. Responde en español claro.';

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanBase64,
              },
            },
            {
              text: `Analiza esta captura (${String(payload?.contextNote || 'Escritorio Windows').slice(0, 120)}) buscando estafas o phishing.`,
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
  if (localStaticServer) {
    try {
      localStaticServer.close();
    } catch {
      // Ignore close error
    }
    localStaticServer = null;
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && isQuitting) {
    app.quit();
  }
});
