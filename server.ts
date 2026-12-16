import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import {
  buildShieldBotPromptAddendum,
  createFeedbackEntry,
  normalizeSecurityAnalysis,
  SHIELDBOT_SYSTEM_INSTRUCTION,
  SHIELDGUARD_SYSTEM_INSTRUCTION,
  validateFeedbackDraft,
  type FeedbackItem,
} from './src/utils/analysis.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const GEMINI_MODEL = 'gemini-4-hydrogen';
const GEMINI_CHAT_MODEL = 'gemini-4-hydrogen';
const GEMINI_FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const feedbackStore: FeedbackItem[] = [];

function isTransientModelUnavailable(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  const lower = message.toLowerCase();
  const statusCode =
    typeof (err as { status?: number })?.status === 'number'
      ? (err as { status: number }).status
      : 0;
  return (
    statusCode === 503 ||
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded')
  );
}

const PRIMARY_MODEL_TIMEOUT_MS = 8000;

async function generateWithFallback(
  ai: GoogleGenAI,
  primaryModel: string,
  request: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>,
) {
  try {
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        ai.models.generateContent({
          model: primaryModel,
          ...request,
        }),
        new Promise<never>((_resolve, reject) => {
          timeoutId = setTimeout(() => {
            reject(new Error('503 PRIMARY_MODEL_TIMEOUT'));
          }, PRIMARY_MODEL_TIMEOUT_MS);
        }),
      ]);
    } finally {
      if (timeoutId !== undefined) clearTimeout(timeoutId);
    }
  } catch (err) {
    if (primaryModel !== GEMINI_FALLBACK_MODEL && isTransientModelUnavailable(err)) {
      return await ai.models.generateContent({
        model: GEMINI_FALLBACK_MODEL,
        ...request,
      });
    }
    throw err;
  }
}

function getFriendlyApiError(
  err: unknown,
  context: 'image' | 'text' | 'chat' = 'image',
): { status: number; titulo: string; detalles: string[] } {
  const message = err instanceof Error ? err.message : String(err);
  const lower = message.toLowerCase();
  const statusCode =
    typeof (err as { status?: number })?.status === 'number'
      ? (err as { status: number }).status
      : 500;

  if (
    statusCode === 400 ||
    statusCode === 401 ||
    statusCode === 403 ||
    lower.includes('api_key') ||
    lower.includes('permission_denied') ||
    lower.includes('api key')
  ) {
    return {
      status: 401,
      titulo: 'API Key de Gemini inválida o no configurada',
      detalles: [
        'Verifica la clave configurada en el entorno del servidor.',
        'Confirma que la API Key de Gemini tenga permisos activos.',
        'La aplicación sigue activa y lista para reintentar.',
      ],
    };
  }

  if (statusCode === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      titulo: 'Cuota gratuita de Gemini alcanzada',
      detalles: [
        'Se alcanzó temporalmente el límite de solicitudes por minuto.',
        'Espera unos segundos antes de ejecutar un nuevo análisis.',
        'El Escudo Automático pausa escaneos redundantes para ahorrar cuota.',
      ],
    };
  }

  if (isTransientModelUnavailable(err)) {
    return {
      status: 503,
      titulo: 'Servicio de IA con alta demanda temporal',
      detalles: [
        'Los servidores de Gemini están experimentando picos temporales de tráfico.',
        'Intenta enviar nuevamente tu consulta en unos segundos.',
        'El analizador local y las herramientas de seguridad siguen activos.',
      ],
    };
  }

  if (
    lower.includes('fetch') ||
    lower.includes('network') ||
    lower.includes('enotfound') ||
    lower.includes('timeout')
  ) {
    return {
      status: 503,
      titulo: 'Sin conexión con Gemini AI',
      detalles: [
        'No se pudo establecer comunicación con los servidores de Google.',
        'Comprueba tu acceso a Internet o firewall de Windows.',
        'Vuelve a intentarlo cuando se restablezca la conexión.',
      ],
    };
  }

  if (context === 'chat') {
    return {
      status: 500,
      titulo: 'ShieldBot AI no pudo responder ahora',
      detalles: [
        'Ocurrió una incidencia temporal al procesar tu consulta.',
        'Intenta enviar tu mensaje nuevamente en unos segundos.',
        'ShieldGuard AI continúa ejecutándose con normalidad.',
      ],
    };
  }

  if (context === 'text') {
    return {
      status: 500,
      titulo: 'Error al analizar el texto o URL',
      detalles: [
        'Ocurrió una incidencia temporal al consultar el motor IA.',
        'El motor heurístico local puede evaluar el contenido al instante.',
        'ShieldGuard AI continúa ejecutándose con normalidad.',
      ],
    };
  }

  return {
    status: 500,
    titulo: 'Error al analizar la captura',
    detalles: [
      'Ocurrió una incidencia temporal al procesar la imagen.',
      'Asegúrate de que la captura sea legible y vuelve a intentarlo.',
      'ShieldGuard AI continúa ejecutándose con normalidad.',
    ],
  };
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({ limit: '15mb' }));

  app.get('/favicon.ico', (_req, res) => {
    const iconPath = path.resolve(__dirname, 'public', 'icon.png');
    if (fs.existsSync(iconPath)) {
      res.sendFile(iconPath);
      return;
    }
    res.status(204).end();
  });

const AUTH_PROBE_CACHE_TTL_MS = 45_000;
let cachedAuthProbe: {
  timestampMs: number;
  payload: {
    checkedAt: string;
    authorizedDomains: string[];
    emailEnabled: boolean;
    microsoftEnabled: boolean;
    githubEnabled: boolean;
  };
} | null = null;

function readFirebaseConfigForProbe(): { apiKey?: string; authDomain?: string } {
  try {
    const raw = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf-8');
    return JSON.parse(raw) as { apiKey?: string; authDomain?: string };
  } catch {
    return {};
  }
}

async function probeFirebaseAuthProvidersOnServer() {
  const now = Date.now();
  if (cachedAuthProbe && now - cachedAuthProbe.timestampMs < AUTH_PROBE_CACHE_TTL_MS) {
    return cachedAuthProbe.payload;
  }

  const cfg = readFirebaseConfigForProbe();
  const apiKey = cfg.apiKey || '';
  const authDomain = cfg.authDomain || 'localhost';
  const checkedAt = new Date(now).toISOString();

  if (!apiKey) {
    return {
      checkedAt,
      authorizedDomains: [] as string[],
      emailEnabled: false,
      microsoftEnabled: false,
      githubEnabled: false,
    };
  }

  const continueUri = `https://${authDomain}/__/auth/handler`;
  let authorizedDomains: string[] = [];
  let emailEnabled = false;
  let microsoftEnabled = false;
  let githubEnabled = false;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const [projRes, emailRes, msRes, ghRes] = await Promise.all([
      fetch(`https://identitytoolkit.googleapis.com/v1/projects?key=${encodeURIComponent(apiKey)}`, {
        signal: controller.signal,
      }).catch(() => null),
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
          signal: controller.signal,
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
          signal: controller.signal,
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
          signal: controller.signal,
        },
      ).catch(() => null),
    ]);

    if (projRes && projRes.ok) {
      const projJson = (await projRes.json().catch(() => ({}))) as {
        authorizedDomains?: string[];
      };
      if (Array.isArray(projJson.authorizedDomains)) {
        authorizedDomains = projJson.authorizedDomains.filter(
          (d): d is string => typeof d === 'string',
        );
      }
    }

    if (emailRes) {
      const emailJson = (await emailRes.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      const errMsg = String(emailJson?.error?.message || '').toUpperCase();
      if (
        emailRes.ok ||
        errMsg.includes('INVALID_LOGIN_CREDENTIALS') ||
        errMsg.includes('EMAIL_NOT_FOUND') ||
        errMsg.includes('INVALID_PASSWORD') ||
        errMsg.includes('USER_DISABLED')
      ) {
        emailEnabled = true;
      }
    }

    if (msRes && msRes.ok) {
      microsoftEnabled = true;
    }

    if (ghRes && ghRes.ok) {
      githubEnabled = true;
    }
  } finally {
    clearTimeout(timer);
  }

  const payload = {
    checkedAt,
    authorizedDomains,
    emailEnabled,
    microsoftEnabled,
    githubEnabled,
  };
  cachedAuthProbe = { timestampMs: now, payload };
  return payload;
}

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, model: GEMINI_MODEL });
  });

  app.get('/api/auth-status', async (_req, res) => {
    try {
      const status = await probeFirebaseAuthProvidersOnServer();
      res.json(status);
    } catch {
      res.json({
        checkedAt: new Date().toISOString(),
        authorizedDomains: [],
        emailEnabled: false,
        microsoftEnabled: false,
        githubEnabled: false,
      });
    }
  });

  app.post('/api/analyze', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(401).json({
          titulo: 'Falta configurar GEMINI_API_KEY en el servidor',
          detalles: [
            'Configura tu clave en el panel Secrets de AI Studio o en .env.',
            'En la versión Electron Windows (.exe), puedes guardarla en Ajustes.',
            'ShieldGuard AI requiere una clave válida de Google Gemini.',
          ],
        });
        return;
      }

      const { imageBase64, mimeType, contextNote } = req.body ?? {};
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({
          titulo: 'No se recibió captura de pantalla',
          detalles: [
            'Selecciona una pantalla o sube una captura para analizar.',
            'En Electron para Windows se utiliza desktopCapturer nativo.',
            'Intenta capturar nuevamente con Ctrl + Shift + S.',
          ],
        });
        return;
      }

      const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');
      if (!cleanBase64 || cleanBase64.length > 14_000_000) {
        res.status(413).json({
          titulo: 'Imagen demasiado grande o inválida',
          detalles: [
            'La captura supera el tamaño máximo permitido (10 MB).',
            'Reduce la resolución e intenta nuevamente.',
            'ShieldGuard AI continúa protegido.',
          ],
        });
        return;
      }

      const allowedMimes = new Set(['image/png', 'image/jpeg', 'image/webp']);
      const safeMime =
        typeof mimeType === 'string' && allowedMimes.has(mimeType) ? mimeType : 'image/png';

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const safeContext =
        typeof contextNote === 'string' ? contextNote.trim().slice(0, 120) : '';
      const promptText = safeContext
        ? `Analiza esta captura de pantalla (${safeContext}) buscando estafas, phishing, URLs falsas o ingeniería social.`
        : 'Analiza esta captura de pantalla en busca de estafas, phishing, URLs falsas o ingeniería social.';

      const response = await generateWithFallback(ai, GEMINI_MODEL, {
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: safeMime,
                data: cleanBase64,
              },
            },
            { text: promptText },
          ],
        },
        config: {
          systemInstruction: SHIELDGUARD_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              nivel_riesgo: {
                type: Type.STRING,
                enum: ['SEGURO', 'SOSPECHOSO', 'PELIGRO'],
                description: 'Nivel de riesgo detectado en la pantalla.',
              },
              confianza: {
                type: Type.INTEGER,
                description: 'Porcentaje de confianza entre 0 y 100.',
              },
              titulo: {
                type: Type.STRING,
                description: 'Título breve en español, máximo 6 palabras.',
              },
              detalles: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Exactamente 3 puntos cortos y claros en español.',
              },
            },
            required: ['nivel_riesgo', 'confianza', 'titulo', 'detalles'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Empty response from Gemini');
      }
      const parsed = JSON.parse(rawText);
      const normalized = normalizeSecurityAnalysis(parsed);
      res.json(normalized);
    } catch (err) {
      const mapped = getFriendlyApiError(err, 'image');
      res.status(mapped.status).json({
        titulo: mapped.titulo,
        detalles: mapped.detalles,
      });
    }
  });

  app.post('/api/analyze-text', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(401).json({
          titulo: 'Falta configurar GEMINI_API_KEY en el servidor',
          detalles: [
            'Configura tu clave en el entorno del servidor.',
            'En la versión Electron Windows (.exe), puedes guardarla en Ajustes.',
            'El analizador heurístico local sigue disponible sin conexión.',
          ],
        });
        return;
      }

      const { content } = req.body ?? {};
      if (!content || typeof content !== 'string' || !content.trim()) {
        res.status(400).json({
          titulo: 'Ingresa una URL o mensaje para analizar',
          detalles: [
            'Pega un enlace, correo o mensaje de WhatsApp/Telegram.',
            'ShieldGuard AI evaluará dominio, typosquatting e ingeniería social.',
            'El resultado incluirá veredicto y 3 recomendaciones claras.',
          ],
        });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const response = await generateWithFallback(ai, GEMINI_MODEL, {
        contents: `Analiza la siguiente URL, correo o mensaje recibido en Windows en busca de phishing, estafa, suplantación o ingeniería social:\n\n${content.trim().slice(0, 4000)}`,
        config: {
          systemInstruction: SHIELDGUARD_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              nivel_riesgo: {
                type: Type.STRING,
                enum: ['SEGURO', 'SOSPECHOSO', 'PELIGRO'],
              },
              confianza: {
                type: Type.INTEGER,
              },
              titulo: {
                type: Type.STRING,
              },
              detalles: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['nivel_riesgo', 'confianza', 'titulo', 'detalles'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Empty response from model');
      }
      const parsed = JSON.parse(rawText);
      res.json(normalizeSecurityAnalysis(parsed));
    } catch (err) {
      const mapped = getFriendlyApiError(err, 'text');
      res.status(mapped.status).json({
        titulo: mapped.titulo,
        detalles: mapped.detalles,
      });
    }
  });

  app.post('/api/chat', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(401).json({
          titulo: 'Falta configurar GEMINI_API_KEY en el servidor',
          message:
            'Configura tu API Key en el panel Secrets para conversar con ShieldBot AI.',
        });
        return;
      }

      const { message, history, mode, systemContext } = req.body ?? {};
      if (!message || typeof message !== 'string' || !message.trim()) {
        res.status(400).json({
          titulo: 'Mensaje vacío',
          message: 'Escribe una pregunta o pega el texto sospechoso que quieras consultar.',
        });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const priorTurns = Array.isArray(history)
        ? history
            .filter(
              (m): m is { role: 'user' | 'assistant'; text: string } =>
                Boolean(m) &&
                (m.role === 'user' || m.role === 'assistant') &&
                typeof m.text === 'string' &&
                m.text.trim().length > 0,
            )
            .slice(-10)
            .map((m) => ({
              role: m.role === 'assistant' ? 'model' : 'user',
              parts: [{ text: m.text.trim().slice(0, 2000) }],
            }))
        : [];

      const contents = [
        ...priorTurns,
        {
          role: 'user',
          parts: [{ text: message.trim().slice(0, 3000) }],
        },
      ];

      const addendum = buildShieldBotPromptAddendum(
        typeof mode === 'string' ? mode : undefined,
        typeof systemContext === 'string' ? systemContext : undefined,
      );
      const fullSystemInstruction = addendum
        ? `${SHIELDBOT_SYSTEM_INSTRUCTION}\n\n${addendum}`
        : SHIELDBOT_SYSTEM_INSTRUCTION;

      const response = await generateWithFallback(ai, GEMINI_CHAT_MODEL, {
        contents,
        config: {
          systemInstruction: fullSystemInstruction,
        },
      });

      const reply = (response.text ?? '').trim();
      if (!reply) {
        throw new Error('Empty chat response');
      }
      res.json({ reply });
    } catch (err) {
      const mapped = getFriendlyApiError(err, 'chat');
      res.status(mapped.status).json({
        titulo: mapped.titulo,
        message: mapped.detalles.join(' '),
      });
    }
  });

  app.get('/api/feedback', (_req, res) => {
    res.json({ items: feedbackStore });
  });

  app.post('/api/feedback', (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const draft = {
      author: typeof body.author === 'string' ? body.author : '',
      category: typeof body.category === 'string' ? body.category : 'Nueva Función',
      priority: typeof body.priority === 'string' ? body.priority : 'Media',
      title: typeof body.title === 'string' ? body.title : '',
      description: typeof body.description === 'string' ? body.description : '',
    };

    const validation = validateFeedbackDraft(draft);
    if (!validation.valid) {
      res.status(400).json({ ok: false, error: validation.error });
      return;
    }

    const item = createFeedbackEntry(draft);
    feedbackStore.unshift(item);
    if (feedbackStore.length > 50) feedbackStore.length = 50;
    res.status(201).json({ ok: true, item });
  });

  const httpServer = http.createServer(app);
  const distDir = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (isProd) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ShieldGuard AI server listening on http://localhost:${PORT}`);
  });
}

createServer();
