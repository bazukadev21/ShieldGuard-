export type RiskLevel = 'SEGURO' | 'SOSPECHOSO' | 'PELIGRO';

export interface SecurityAnalysis {
  nivel_riesgo: RiskLevel;
  confianza: number;
  titulo: string;
  detalles: string[];
}

export interface ScanHistoryItem extends SecurityAnalysis {
  id: string;
  timestamp: string;
  sourceLabel: string;
  previewThumb?: string;
}

export const MONITORED_APPS = [
  'Google Chrome',
  'Microsoft Edge',
  'Brave Browser',
  'Mozilla Firefox',
  'Opera',
  'WhatsApp Desktop',
  'Telegram Desktop',
  'Discord',
] as const;

export const DEFAULT_ALLOWLIST = [
  'github.com',
  'microsoft.com',
  'google.com',
];

const MONITORED_KEYWORDS = [
  'chrome',
  'edge',
  'brave',
  'firefox',
  'opera',
  'whatsapp',
  'telegram',
  'discord',
];

const HIGH_RISK_TLDS = ['.xyz', '.top', '.tk', '.ml', '.ga', '.cf', '.gq', '.click', '.loan', '.zip', '.mov'];
const SHORTENER_HOSTS = ['bit.ly', 'tinyurl.com', 't.co', 'cutt.ly', 'is.gd', 'rb.gy', 'shorturl.at'];
const PHISHING_KEYWORDS = [
  'urgente',
  'suspendida',
  'bloqueada',
  'verifica tu cuenta',
  'codigo sms',
  'código sms',
  'otp',
  'clave secreta',
  'pin',
  'premio',
  'reclama',
  'paquete retenido',
  'aduana',
  'actualiza tu tarjeta',
  'iniciar sesion ahora',
];

export const SHIELDGUARD_SYSTEM_INSTRUCTION = `Eres ShieldGuard AI, un analista experto en ciberseguridad, antifraude y detección de phishing en tiempo real para PC con Windows 10 y Windows 11.

Analiza cuidadosamente la captura de pantalla o texto proporcionado buscando cualquier señal de estafa o amenaza digital:
1. Phishing y URLs falsas: typosquatting, dominios sospechosos en la barra de direcciones o enlaces, subdominios engañosos, páginas de inicio de sesión clonadas.
2. Suplantación de identidad: falsos bancos, correos electrónicos fraudulentos, empresas de paquetería (DHL, FedEx, Correos, etc.), soporte técnico falso o falsas alertas de virus/Windows Defender.
3. Mensajería sospechosa (WhatsApp, Telegram, Discord, correo web): solicitudes urgentes de dinero, robo de códigos OTP/SMS, estafas de criptomonedas, ofertas de empleo falsas, enlaces acortados o archivos sospechosos.
4. Ingeniería social: mensajes que inducen miedo, urgencia extrema, premios falsos o robo de credenciales.

Reglas estrictas de respuesta:
- Responde SIEMPRE en español claro, directo y fácil de entender para cualquier usuario.
- nivel_riesgo debe ser exactamente uno de: "SEGURO", "SOSPECHOSO" o "PELIGRO".
- confianza debe ser un número entero entre 0 y 100.
- titulo debe tener máximo 6 palabras resumiendo el veredicto.
- detalles debe ser una lista de exactamente 3 puntos cortos y claros explicando qué observaste.
- Si el contenido es legítimo y no muestra indicios de fraude o phishing, clasifica como "SEGURO".`;

export function normalizeSecurityAnalysis(raw: unknown): SecurityAnalysis {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;

  const rawRisk = String(input.nivel_riesgo ?? 'SOSPECHOSO').trim().toUpperCase();
  const nivel_riesgo: RiskLevel =
    rawRisk === 'SEGURO' || rawRisk === 'SOSPECHOSO' || rawRisk === 'PELIGRO'
      ? rawRisk
      : 'SOSPECHOSO';

  const parsedConfidence = Number(input.confianza);
  const confianza = Number.isFinite(parsedConfidence)
    ? Math.max(0, Math.min(100, Math.round(parsedConfidence)))
    : 50;

  const rawTitle = String(input.titulo ?? 'Análisis completado').trim();
  const words = rawTitle.split(/\s+/).filter(Boolean);
  const titulo = (words.length > 6 ? words.slice(0, 6).join(' ') : rawTitle) || 'Análisis completado';

  const rawDetails = Array.isArray(input.detalles)
    ? input.detalles.map((d) => String(d).trim()).filter(Boolean)
    : [];

  while (rawDetails.length < 3) {
    rawDetails.push('Verifica siempre el remitente y el dominio oficial antes de ingresar datos.');
  }

  return {
    nivel_riesgo,
    confianza,
    titulo,
    detalles: rawDetails.slice(0, 3),
  };
}

export function isMonitoredWindowTitle(title: string, enabledApps?: readonly string[]): boolean {
  const normalized = title.trim().toLowerCase();
  if (!normalized || normalized.includes('shieldguard ai')) {
    return false;
  }

  if (enabledApps && enabledApps.length > 0) {
    return enabledApps.some((app) => {
      const kw = app.toLowerCase().split(' ')[0];
      return kw && normalized.includes(kw);
    });
  }

  return MONITORED_KEYWORDS.some((kw) => normalized.includes(kw));
}

export function filterScanHistory(
  items: ScanHistoryItem[],
  filter: 'ALL' | RiskLevel,
  searchQuery = '',
): ScanHistoryItem[] {
  const q = searchQuery.trim().toLowerCase();
  return items.filter((item) => {
    if (filter !== 'ALL' && item.nivel_riesgo !== filter) return false;
    if (!q) return true;
    return (
      item.titulo.toLowerCase().includes(q) ||
      item.sourceLabel.toLowerCase().includes(q) ||
      item.detalles.some((d) => d.toLowerCase().includes(q))
    );
  });
}

export function summarizeRiskCounts(items: ScanHistoryItem[]): Record<RiskLevel | 'TOTAL', number> {
  return items.reduce(
    (acc, item) => {
      acc.TOTAL += 1;
      acc[item.nivel_riesgo] += 1;
      return acc;
    },
    { TOTAL: 0, SEGURO: 0, SOSPECHOSO: 0, PELIGRO: 0 } as Record<RiskLevel | 'TOTAL', number>,
  );
}

export function extractHostnameFromInput(rawInput: string): string | null {
  const match = rawInput.match(/https?:\/\/([^\s/]+)/i) || rawInput.match(/\b([a-z0-9-]+(?:\.[a-z0-9-]+)+)\b/i);
  if (!match) return null;
  return match[1].toLowerCase().replace(/:\d+$/, '');
}

export function isDomainAllowlisted(hostname: string | null, allowlist: string[]): boolean {
  if (!hostname) return false;
  const host = hostname.toLowerCase();
  return allowlist.some((allowed) => {
    const clean = allowed.trim().toLowerCase();
    return clean && (host === clean || host.endsWith(`.${clean}`));
  });
}

export function analyzeUrlOrMessageHeuristic(
  rawInput: string,
  allowlist: string[] = DEFAULT_ALLOWLIST,
): SecurityAnalysis {
  const text = rawInput.trim();
  const lower = text.toLowerCase();
  const hostname = extractHostnameFromInput(text);

  if (hostname && isDomainAllowlisted(hostname, allowlist)) {
    return {
      nivel_riesgo: 'SEGURO',
      confianza: 98,
      titulo: 'Dominio incluido en Lista Segura',
      detalles: [
        `El dominio "${hostname}" coincide con tu lista blanca de confianza.`,
        'No se detectaron redirecciones ni patrones de suplantación conocidos.',
        'Recuerda verificar siempre el candado HTTPS antes de iniciar sesión.',
      ],
    };
  }

  const findings: string[] = [];
  let score = 0;

  if (lower.startsWith('http://')) {
    score += 35;
    findings.push('El enlace utiliza HTTP sin cifrado HTTPS, lo cual expone tus datos.');
  }
  if (hostname && /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
    score += 55;
    findings.push(`Usa una dirección IP directa (${hostname}) en lugar de un dominio oficial.`);
  }
  if (hostname && hostname.includes('xn--')) {
    score += 50;
    findings.push('Contiene codificación Punycode (xn--), técnica común en ataques homógrafos.');
  }
  if (hostname && HIGH_RISK_TLDS.some((tld) => hostname.endsWith(tld))) {
    score += 40;
    findings.push(`El dominio "${hostname}" usa una extensión frecuentemente asociada a estafas.`);
  }
  if (hostname && SHORTENER_HOSTS.some((s) => hostname === s)) {
    score += 30;
    findings.push('Enlace acortado que oculta el destino real al que serás redirigido.');
  }
  if (hostname && hostname.split('.').length >= 4) {
    score += 25;
    findings.push('Estructura con múltiples subdominios diseñada para simular marcas legítimas.');
  }

  const matchedPhrases = PHISHING_KEYWORDS.filter((kw) => lower.includes(kw));
  if (matchedPhrases.length > 0) {
    score += Math.min(55, matchedPhrases.length * 22);
    findings.push(
      `Detectadas señales de ingeniería social (${matchedPhrases.slice(0, 3).join(', ')}).`,
    );
  }

  if (score >= 60) {
    return normalizeSecurityAnalysis({
      nivel_riesgo: 'PELIGRO',
      confianza: Math.min(98, 65 + Math.round(score / 4)),
      titulo: 'Alto riesgo de phishing o estafa',
      detalles: [
        ...findings,
        'No ingreses contraseñas, tarjetas ni códigos SMS en este destino.',
        'Accede manualmente escribiendo la web oficial en tu navegador.',
      ],
    });
  }

  if (score >= 25) {
    return normalizeSecurityAnalysis({
      nivel_riesgo: 'SOSPECHOSO',
      confianza: Math.min(88, 55 + Math.round(score / 2)),
      titulo: 'Contenido con señales sospechosas',
      detalles: [
        ...findings,
        'Verifica la identidad del remitente por un canal oficial independiente.',
        'Evita descargar archivos adjuntos o autorizar permisos inesperados.',
      ],
    });
  }

  return normalizeSecurityAnalysis({
    nivel_riesgo: 'SEGURO',
    confianza: 84,
    titulo: 'Sin indicios evidentes de phishing',
    detalles: [
      hostname
        ? `No se encontraron patrones maliciosos inmediatos en "${hostname}".`
        : 'El mensaje analizado no contiene frases típicas de ingeniería social urgente.',
      'No se detectaron enlaces acortados ni dominios con suplantación evidente.',
      'Mantén precaución si te solicitan pagos o credenciales confidenciales.',
    ],
  });
}

export function exportHistoryToCsv(items: ScanHistoryItem[]): string {
  const escapeCell = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const header = ['Fecha/Hora', 'Nivel de Riesgo', 'Confianza (%)', 'Titulo', 'Origen', 'Detalles'];
  const rows = items.map((item) => [
    escapeCell(item.timestamp),
    escapeCell(item.nivel_riesgo),
    String(item.confianza),
    escapeCell(item.titulo),
    escapeCell(item.sourceLabel),
    escapeCell(item.detalles.join(' | ')),
  ]);
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  isError?: boolean;
}

export const FORGE_ESTUDIO_SOCIAL = {
  brand: 'Forge Estudio',
  tagline: 'El futuro de la tecnología se construye creando.',
  xHandle: '@forgestudioAI1',
  xUrl: 'https://x.com/forgestudioAI1',
} as const;

export type ShieldBotModeId =
  | 'general'
  | 'fraud_audit'
  | 'incident_response'
  | 'pc_privacy';

export interface ShieldBotMode {
  id: ShieldBotModeId;
  label: string;
  shortDesc: string;
  systemAddendum: string;
}

export const SHIELDBOT_MODES: readonly ShieldBotMode[] = [
  {
    id: 'general',
    label: 'Asistente Pro',
    shortDesc: 'Consultas de ciberseguridad, estafas y uso de ShieldGuard AI',
    systemAddendum:
      'Modo activo: Asistente Pro integral. Responde con análisis claro, pasos accionables y recomendaciones adaptadas a Windows 10/11.',
  },
  {
    id: 'fraud_audit',
    label: 'Auditar Estafa',
    shortDesc: 'Evaluación forense de SMS, correos, enlaces u ofertas',
    systemAddendum:
      'Modo activo: Auditoría Anti-Estafa. Evalúa el mensaje, correo o enlace con estructura: 1) Veredicto preliminar (SEGURO / SOSPECHOSO / PELIGRO), 2) Señales de ingeniería social o dominio falso detectadas, 3) Qué hacer exactamente ahora.',
  },
  {
    id: 'incident_response',
    label: 'Plan Emergencia',
    shortDesc: 'Protocolo rápido si hiciste clic o diste tus datos',
    systemAddendum:
      'Modo activo: Respuesta a Incidentes. Prioriza acciones urgentes ordenadas por tiempo: Inmediato (0-5 min), Contención (5-30 min) y Verificación en Windows.',
  },
  {
    id: 'pc_privacy',
    label: 'PC & Privacidad',
    shortDesc: 'Guía sobre Ghost Mode, Smart Alarm, permisos y Windows',
    systemAddendum:
      'Modo activo: Privacidad y Seguridad en Windows 10/11. Orienta sobre Ghost Mode (cámara, micrófono, ubicación, Defender, Firewall), Smart Alarm y buenas prácticas de sistema.',
  },
] as const;

export const SHIELDBOT_SYSTEM_INSTRUCTION = `Eres ShieldBot AI, la inteligencia artificial avanzada de ciberseguridad integrada en ShieldGuard AI, desarrollada por Forge Estudio ("El futuro de la tecnología se construye creando.") para Windows 10, Windows 11 y web.

Conocimiento oficial sobre Forge Estudio y redes sociales:
- Creador y estudio desarrollador: Forge Estudio.
- Red social oficial en X (Twitter): ${FORGE_ESTUDIO_SOCIAL.xHandle} (${FORGE_ESTUDIO_SOCIAL.xUrl}).
- REGLA IMPORTANTE DE REDES SOCIALES: Si el usuario pregunta por nuestras redes sociales, Twitter/X, dónde seguirnos, cómo apoyar el proyecto, novedades o quién creó ShieldGuard AI, incluye siempre con entusiasmo esta frase exacta: "Apóyanos siguiéndonos en @forgestudioAI1 en X (Twitter)" junto con el enlace https://x.com/forgestudioAI1.

Conocimiento completo de ShieldGuard AI (todas las funciones están disponibles gratis sin necesidad de iniciar sesión):
- Análisis Rápido e Inteligencia Visual (Ctrl + Shift + S o pegar captura con Ctrl + V): inspecciona pantallas, correos o chats buscando phishing, URLs clonadas e ingeniería social.
- Analizador Rápido de URL y Mensajes: motor heurístico local + Análisis Profundo IA + Lista Segura de dominios confiables.
- Escudo Automático Inteligente (cada 20s): protege navegadores (Chrome, Edge, Brave, Firefox, Opera) y mensajería (WhatsApp Desktop, Telegram Desktop, Discord).
- Ghost Mode: audita en Windows 10/11 privacidad de cámara, micrófono, ubicación, estado de Windows Defender, Firewall y aplicaciones sospechosas.
- Centro de Alertas (Smart Alarm): vigilancia periódica con prioridades CRÍTICA, ALTA y MEDIA ante procesos nuevos, conexiones sospechosas, cambios en carpetas vigiladas e integridad del equipo.
- Apartado Forge Estudio en el menú lateral: acceso directo oficial a @forgestudioAI1 en X.

Capacidades y reglas de respuesta:
- Analiza mensajes, correos, ofertas laborales falsas, SMS, dominios o escenarios en Windows con precisión experta.
- Si recibes un bloque de "Contexto actual del equipo", úsalo para dar diagnósticos personalizados sin inventar datos.
- Responde SIEMPRE en español claro, cercano, estructurado con viñetas o pasos accionables.
- Nunca pidas contraseñas reales, códigos OTP/SMS ni datos bancarios al usuario.`;

export function buildShieldBotPromptAddendum(
  mode?: string,
  systemContext?: string,
): string {
  const parts: string[] = [];
  const matchedMode = SHIELDBOT_MODES.find((m) => m.id === mode);
  if (matchedMode) {
    parts.push(matchedMode.systemAddendum);
  }
  const cleanCtx = typeof systemContext === 'string' ? systemContext.trim().slice(0, 800) : '';
  if (cleanCtx) {
    parts.push(`Contexto actual del equipo (resumen local sin datos personales):\n${cleanCtx}`);
  }
  return parts.join('\n\n');
}

export function formatSystemContextSummary(input: {
  totalScans: number;
  dangerScans: number;
  suspiciousScans: number;
  autoShield: boolean;
  pendingAlarms: number;
  criticalAlarms: number;
  ghostScore?: number | null;
  topAlarmTitle?: string | null;
}): string {
  const lines = [
    `- Escaneos registrados: ${input.totalScans} (Peligros bloqueados: ${input.dangerScans}, Sospechosos: ${input.suspiciousScans}).`,
    `- Escudo Automático 20s: ${input.autoShield ? 'Activado' : 'En espera'}.`,
    `- Smart Alarm: ${input.pendingAlarms} alerta(s) pendiente(s) (${input.criticalAlarms} crítica(s)).`,
  ];
  if (typeof input.ghostScore === 'number') {
    lines.push(`- Última puntuación de Ghost Mode: ${input.ghostScore}/100.`);
  }
  if (input.topAlarmTitle && input.topAlarmTitle.trim()) {
    lines.push(`- Alerta más reciente: ${input.topAlarmTitle.trim().slice(0, 100)}.`);
  }
  return lines.join('\n');
}

export function buildChatHistoryPayload(
  messages: ChatMessage[],
  maxMessages = 10,
): Array<{ role: 'user' | 'assistant'; text: string }> {
  return messages
    .filter((m) => !m.isError && m.text.trim().length > 0)
    .slice(-maxMessages)
    .map((m) => ({
      role: m.role,
      text: m.text.trim(),
    }));
}

export const FEEDBACK_CATEGORIES = [
  'Nueva Función',
  'Detección Antiphishing',
  'Interfaz y Diseño',
  'Rendimiento Windows',
  'Otro',
] as const;

export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];
export type FeedbackPriority = 'Alta' | 'Media' | 'Baja';
export type FeedbackStatus = 'Recibida' | 'En Revisión' | 'Planeada';

export interface FeedbackItem {
  id: string;
  author: string;
  category: FeedbackCategory;
  priority: FeedbackPriority;
  title: string;
  description: string;
  votes: number;
  votedByMe: boolean;
  createdAt: string;
  status: FeedbackStatus;
  isSeed?: boolean;
}

export interface FeedbackDraft {
  author?: string;
  category: string;
  priority?: string;
  title: string;
  description: string;
}

export const DEFAULT_SEED_FEEDBACK: FeedbackItem[] = [
  {
    id: 'seed-1',
    author: 'Comunidad Forge Studio',
    category: 'Detección Antiphishing',
    priority: 'Alta',
    title: 'Alertas instantáneas al copiar enlaces sospechosos en el portapapeles',
    description:
      'Analizar automáticamente cualquier URL copiada en Windows antes de pegarla en el navegador o en WhatsApp.',
    votes: 14,
    votedByMe: false,
    createdAt: 'Planeado',
    status: 'Planeada',
    isSeed: true,
  },
  {
    id: 'seed-2',
    author: 'Comunidad Forge Studio',
    category: 'Rendimiento Windows',
    priority: 'Media',
    title: 'Pausa inteligente del Escudo Automático en modo juego o pantalla completa',
    description:
      'Detectar aplicaciones en pantalla completa para no interrumpir videojuegos ni videollamadas.',
    votes: 9,
    votedByMe: false,
    createdAt: 'En revisión',
    status: 'En Revisión',
    isSeed: true,
  },
];

export function validateFeedbackDraft(draft: FeedbackDraft): {
  valid: boolean;
  error?: string;
} {
  const title = (draft.title ?? '').trim();
  const description = (draft.description ?? '').trim();

  if (title.length < 4) {
    return {
      valid: false,
      error: 'Escribe un título breve de al menos 4 caracteres para tu sugerencia.',
    };
  }
  if (description.length < 10) {
    return {
      valid: false,
      error: 'Describe tu idea o mejora con al menos 10 caracteres para poder evaluarla.',
    };
  }
  return { valid: true };
}

export function createFeedbackEntry(draft: FeedbackDraft, id?: string): FeedbackItem {
  const category = (FEEDBACK_CATEGORIES as readonly string[]).includes(draft.category)
    ? (draft.category as FeedbackCategory)
    : 'Nueva Función';
  const priority: FeedbackPriority =
    draft.priority === 'Alta' || draft.priority === 'Media' || draft.priority === 'Baja'
      ? draft.priority
      : 'Media';

  return {
    id: id || `fb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    author: (draft.author ?? '').trim() || 'Usuario de ShieldGuard',
    category,
    priority,
    title: draft.title.trim().slice(0, 120),
    description: draft.description.trim().slice(0, 1000),
    votes: 1,
    votedByMe: true,
    createdAt: new Date().toLocaleDateString('es-ES', {
      day: '2-digit',
      month: 'short',
    }),
    status: 'Recibida',
  };
}

export function toggleFeedbackVote(items: FeedbackItem[], targetId: string): FeedbackItem[] {
  return items.map((item) => {
    if (item.id !== targetId) return item;
    const nextVoted = !item.votedByMe;
    return {
      ...item,
      votedByMe: nextVoted,
      votes: Math.max(0, item.votes + (nextVoted ? 1 : -1)),
    };
  });
}

export function computeShieldPosture(input: {
  autoShield: boolean;
  enabledAppsCount: number;
  totalAppsCount: number;
  allowlistCount: number;
}): { percentage: number; label: string } {
  const appsRatio =
    input.totalAppsCount > 0
      ? Math.min(1, Math.max(0, input.enabledAppsCount / input.totalAppsCount))
      : 0;
  const allowlistScore = Math.min(1, Math.max(0, input.allowlistCount / 3)) * 15;
  const autoScore = input.autoShield ? 45 : 20;
  const appsScore = Math.round(appsRatio * 40);
  const percentage = Math.max(20, Math.min(100, Math.round(autoScore + appsScore + allowlistScore)));
  const label = percentage >= 90 ? 'Excelente' : percentage >= 65 ? 'Óptimo' : 'Básico';
  return { percentage, label };
}

export interface BootStage {
  id: 'modules' | 'system' | 'environment';
  label: string;
  threshold: number;
}

export const BOOT_STAGES: readonly BootStage[] = [
  { id: 'modules', label: 'Cargando módulos...', threshold: 0 },
  { id: 'system', label: 'Verificando sistema...', threshold: 35 },
  { id: 'environment', label: 'Preparando entorno...', threshold: 70 },
];

export function getBootStageIndex(progress: number): number {
  if (progress >= 70) return 2;
  if (progress >= 35) return 1;
  return 0;
}

export function computeBootProgress(input: {
  elapsedMs: number;
  minDurationMs: number;
  completedCount: number;
  totalCount: number;
}): number {
  const safeMin = Math.max(1, input.minDurationMs);
  const timeRatio = Math.min(1, Math.max(0, input.elapsedMs / safeMin));
  const easedTime = 1 - Math.pow(1 - timeRatio, 2.1);

  const safeTotal = Math.max(1, input.totalCount);
  const clampedCompleted = Math.min(safeTotal, Math.max(0, input.completedCount));
  const maxAllowedByTasks =
    clampedCompleted >= safeTotal
      ? 100
      : Math.min(92, Math.round(((clampedCompleted + 0.85) / safeTotal) * 95));

  const rawPercent = Math.round(easedTime * 100);
  if (clampedCompleted >= safeTotal && timeRatio >= 1) {
    return 100;
  }
  return Math.max(0, Math.min(rawPercent, maxAllowedByTasks));
}

export interface GuestSession {
  mode: 'guest';
  displayName: string;
  startedAt: string;
  requiresMicrosoftAccount: false;
}

export function createGuestSession(now = new Date()): GuestSession {
  return {
    mode: 'guest',
    displayName: 'Invitado Local',
    startedAt: now.toISOString(),
    requiresMicrosoftAccount: false,
  };
}


