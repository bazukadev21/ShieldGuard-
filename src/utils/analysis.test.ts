import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeUrlOrMessageHeuristic,
  buildChatHistoryPayload,
  createFeedbackEntry,
  DEFAULT_ALLOWLIST,
  DEFAULT_SEED_FEEDBACK,
  exportHistoryToCsv,
  extractHostnameFromInput,
  filterScanHistory,
  isDomainAllowlisted,
  isMonitoredWindowTitle,
  normalizeSecurityAnalysis,
  summarizeRiskCounts,
  toggleFeedbackVote,
  validateFeedbackDraft,
  type ChatMessage,
  type ScanHistoryItem,
} from './analysis';

test('normalizeSecurityAnalysis enforces valid risk levels, bounds confidence, and ensures 3 details', () => {
  const result = normalizeSecurityAnalysis({
    nivel_riesgo: 'peligro',
    confianza: 140,
    titulo: 'Posible sitio falso de banco detectado hoy ahora',
    detalles: ['Dominio fraudulento .xyz'],
  });

  assert.equal(result.nivel_riesgo, 'PELIGRO');
  assert.equal(result.confianza, 100);
  assert.equal(result.titulo.split(/\s+/).length, 6);
  assert.equal(result.detalles.length, 3);
});

test('normalizeSecurityAnalysis falls back safely on invalid payloads', () => {
  const result = normalizeSecurityAnalysis({
    nivel_riesgo: 'DESCONOCIDO',
    confianza: -15,
  });

  assert.equal(result.nivel_riesgo, 'SOSPECHOSO');
  assert.equal(result.confianza, 0);
  assert.equal(result.detalles.length, 3);
});

test('isMonitoredWindowTitle matches browsers and messaging apps while ignoring ShieldGuard AI', () => {
  assert.equal(isMonitoredWindowTitle('Inbox - Google Chrome'), true);
  assert.equal(isMonitoredWindowTitle('WhatsApp'), true);
  assert.equal(isMonitoredWindowTitle('Telegram Desktop'), true);
  assert.equal(isMonitoredWindowTitle('Discord | Canal General'), true);
  assert.equal(isMonitoredWindowTitle('ShieldGuard AI — Chrome Monitor'), false);
  assert.equal(isMonitoredWindowTitle('Bloc de notas'), false);
  assert.equal(isMonitoredWindowTitle('Inbox - Google Chrome', ['Mozilla Firefox']), false);
  assert.equal(isMonitoredWindowTitle('Documentacion - Mozilla Firefox', ['Mozilla Firefox']), true);
});

test('filterScanHistory supports risk level and search queries, and summarizeRiskCounts works accurately', () => {
  const items: ScanHistoryItem[] = [
    {
      id: '1',
      timestamp: '10:00:00',
      sourceLabel: 'Chrome',
      nivel_riesgo: 'PELIGRO',
      confianza: 96,
      titulo: 'Phishing bancario',
      detalles: ['Dominio falso', 'Solicitud OTP', 'Sin HTTPS'],
    },
    {
      id: '2',
      timestamp: '10:01:00',
      sourceLabel: 'Edge',
      nivel_riesgo: 'SEGURO',
      confianza: 99,
      titulo: 'Sitio legítimo',
      detalles: ['Certificado válido', 'Sin alertas', 'OK'],
    },
  ];

  assert.equal(filterScanHistory(items, 'ALL').length, 2);
  assert.equal(filterScanHistory(items, 'PELIGRO').length, 1);
  assert.equal(filterScanHistory(items, 'SOSPECHOSO').length, 0);
  assert.equal(filterScanHistory(items, 'ALL', 'otp').length, 1);
  assert.equal(filterScanHistory(items, 'ALL', 'edge').length, 1);

  const counts = summarizeRiskCounts(items);
  assert.deepEqual(counts, { TOTAL: 2, SEGURO: 1, SOSPECHOSO: 0, PELIGRO: 1 });
});

test('extractHostnameFromInput and isDomainAllowlisted handle subdomains and ports', () => {
  assert.equal(extractHostnameFromInput('Visita https://app.github.com:443/login'), 'app.github.com');
  assert.equal(isDomainAllowlisted('app.github.com', DEFAULT_ALLOWLIST), true);
  assert.equal(isDomainAllowlisted('evil-github.com', DEFAULT_ALLOWLIST), false);
});

test('analyzeUrlOrMessageHeuristic detects phishing, safe allowlist domains, and suspicious shorteners', () => {
  const safeRes = analyzeUrlOrMessageHeuristic('https://github.com/forgestudio/shieldguard-ai');
  assert.equal(safeRes.nivel_riesgo, 'SEGURO');
  assert.equal(safeRes.confianza, 98);

  const dangerRes = analyzeUrlOrMessageHeuristic(
    'http://banco-alerta.xyz/login URGENTE verifica tu cuenta y codigo sms o sera bloqueada',
  );
  assert.equal(dangerRes.nivel_riesgo, 'PELIGRO');
  assert.equal(dangerRes.detalles.length, 3);

  const shortenerRes = analyzeUrlOrMessageHeuristic('Revisa tu envio en https://bit.ly/123abc');
  assert.equal(shortenerRes.nivel_riesgo, 'SOSPECHOSO');
});

test('exportHistoryToCsv generates escaped CSV rows', () => {
  const csv = exportHistoryToCsv([
    {
      id: '1',
      timestamp: '12:30:00',
      sourceLabel: 'URL "Prueba"',
      nivel_riesgo: 'PELIGRO',
      confianza: 94,
      titulo: 'Alerta Phishing',
      detalles: ['Punto 1', 'Punto 2', 'Punto 3'],
    },
  ]);

  const lines = csv.split('\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[0].startsWith('Fecha/Hora,Nivel de Riesgo'));
  assert.ok(lines[1].includes('"URL ""Prueba"""'));
});

test('buildChatHistoryPayload filters errors and trims messages cleanly', () => {
  const msgs: ChatMessage[] = [
    { id: '1', role: 'user', text: '  Hola  ', timestamp: '10:00' },
    { id: '2', role: 'assistant', text: 'Error temporal', timestamp: '10:01', isError: true },
    { id: '3', role: 'assistant', text: '¿En qué te ayudo?', timestamp: '10:02' },
  ];
  const payload = buildChatHistoryPayload(msgs, 5);
  assert.deepEqual(payload, [
    { role: 'user', text: 'Hola' },
    { role: 'assistant', text: '¿En qué te ayudo?' },
  ]);
});

test('validateFeedbackDraft, createFeedbackEntry, and toggleFeedbackVote work reliably', () => {
  assert.equal(validateFeedbackDraft({ title: 'ab', description: 'muy corto', category: 'Otro' }).valid, false);
  assert.equal(
    validateFeedbackDraft({
      title: 'Soporte para correos Outlook',
      description: 'Quiero que analice correos recibidos en la app de escritorio.',
      category: 'Nueva Función',
    }).valid,
    true,
  );

  const created = createFeedbackEntry({
    author: '',
    category: 'Interfaz y Diseño',
    priority: 'Alta',
    title: 'Tema oscuro con alto contraste',
    description: 'Agregar aún más detalles visuales en las alertas principales.',
  });
  assert.equal(created.author, 'Usuario de ShieldGuard');
  assert.equal(created.votes, 1);
  assert.equal(created.votedByMe, true);

  const list = [created, ...DEFAULT_SEED_FEEDBACK];
  const toggled = toggleFeedbackVote(list, 'seed-1');
  assert.equal(toggled.find((i) => i.id === 'seed-1')?.votes, 15);
  assert.equal(toggled.find((i) => i.id === 'seed-1')?.votedByMe, true);
});

test('computeShieldPosture calculates deterministic coverage percentage and label', async () => {
  const { computeShieldPosture } = await import('./analysis');
  const full = computeShieldPosture({
    autoShield: true,
    enabledAppsCount: 8,
    totalAppsCount: 8,
    allowlistCount: 3,
  });
  assert.equal(full.percentage, 100);
  assert.equal(full.label, 'Excelente');

  const standby = computeShieldPosture({
    autoShield: false,
    enabledAppsCount: 8,
    totalAppsCount: 8,
    allowlistCount: 3,
  });
  assert.equal(standby.percentage, 75);
  assert.equal(standby.label, 'Óptimo');
});

test('BOOT_STAGES, getBootStageIndex, computeBootProgress, and createGuestSession handle boot progression and local guest login', async () => {
  const { BOOT_STAGES, getBootStageIndex, computeBootProgress, createGuestSession } = await import('./analysis');
  assert.equal(BOOT_STAGES.length, 3);
  assert.equal(BOOT_STAGES[0].label, 'Cargando módulos...');
  assert.equal(BOOT_STAGES[1].label, 'Verificando sistema...');
  assert.equal(BOOT_STAGES[2].label, 'Preparando entorno...');

  assert.equal(getBootStageIndex(10), 0);
  assert.equal(getBootStageIndex(40), 1);
  assert.equal(getBootStageIndex(85), 2);

  assert.equal(
    computeBootProgress({ elapsedMs: 0, minDurationMs: 2400, completedCount: 0, totalCount: 3 }),
    0,
  );
  assert.ok(
    computeBootProgress({ elapsedMs: 3000, minDurationMs: 2400, completedCount: 1, totalCount: 3 }) < 100,
  );
  assert.equal(
    computeBootProgress({ elapsedMs: 2600, minDurationMs: 2400, completedCount: 3, totalCount: 3 }),
    100,
  );

  const session = createGuestSession(new Date('2026-12-14T15:00:00Z'));
  assert.equal(session.mode, 'guest');
  assert.equal(session.displayName, 'Invitado Local');
  assert.equal(session.requiresMicrosoftAccount, false);
  assert.equal(session.startedAt, '2026-12-14T15:00:00.000Z');
});

test('SHIELDBOT_SYSTEM_INSTRUCTION includes @forgestudioAI1 social rule, modes, and context summary', async () => {
  const {
    FORGE_ESTUDIO_SOCIAL,
    SHIELDBOT_MODES,
    SHIELDBOT_SYSTEM_INSTRUCTION,
    buildShieldBotPromptAddendum,
    formatSystemContextSummary,
  } = await import('./analysis');

  assert.equal(FORGE_ESTUDIO_SOCIAL.xHandle, '@forgestudioAI1');
  assert.ok(SHIELDBOT_SYSTEM_INSTRUCTION.includes('@forgestudioAI1'));
  assert.ok(
    SHIELDBOT_SYSTEM_INSTRUCTION.includes(
      'Apóyanos siguiéndonos en @forgestudioAI1 en X (Twitter)',
    ),
  );
  assert.ok(SHIELDBOT_SYSTEM_INSTRUCTION.includes('Ghost Mode'));
  assert.ok(SHIELDBOT_SYSTEM_INSTRUCTION.includes('Smart Alarm'));
  assert.equal(SHIELDBOT_MODES.length, 4);

  const ctx = formatSystemContextSummary({
    totalScans: 5,
    dangerScans: 1,
    suspiciousScans: 2,
    autoShield: true,
    pendingAlarms: 3,
    criticalAlarms: 1,
    ghostScore: 85,
    topAlarmTitle: 'Proceso nuevo sospechoso',
  });
  assert.ok(ctx.includes('Escaneos registrados: 5'));
  assert.ok(ctx.includes('Ghost Mode: 85/100'));
  assert.ok(ctx.includes('Proceso nuevo sospechoso'));

  const addendum = buildShieldBotPromptAddendum('fraud_audit', ctx);
  assert.ok(addendum.includes('Auditoría Anti-Estafa'));
  assert.ok(addendum.includes('Contexto actual del equipo'));
});
