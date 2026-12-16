import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMuteUntilIso,
  countCriticalPendingAlarms,
  countPendingAlarms,
  filterAlarms,
  isAlarmMuted,
  mergeOrDeduplicateAlarms,
  summarizeGhostReport,
  type SmartAlarmAlert,
  type SmartAlarmCandidate,
} from './ghostAndAlarm';

test('summarizeGhostReport accurately classifies protected, partial, and attention_needed states', () => {
  const partial = summarizeGhostReport({
    executedAt: '2026-12-15T12:00:00.000Z',
    environment: 'web_preview',
    checks: [
      {
        id: 'cam',
        category: 'camera',
        label: 'Cámara',
        status: 'verified_ok',
        summary: 'Sin acceso concedido',
        detail: 'Permission prompt',
        source: 'navigator.permissions',
        timestamp: '2026-12-15T12:00:00.000Z',
      },
      {
        id: 'win-reg',
        category: 'system',
        label: 'Registro CapabilityAccessManager',
        status: 'unavailable',
        summary: 'Requiere app de escritorio',
        detail: 'No disponible en web',
        source: 'Web Preview',
        timestamp: '2026-12-15T12:00:00.000Z',
      },
    ],
    sensitiveApps: [],
  });

  assert.equal(partial.overallStatus, 'partial_verification');
  assert.equal(partial.verifiedCount, 1);
  assert.equal(partial.unavailableCount, 1);
  assert.equal(partial.attentionCount, 0);

  const attention = summarizeGhostReport({
    executedAt: '2026-12-15T12:01:00.000Z',
    environment: 'windows_electron',
    checks: [
      {
        id: 'mic',
        category: 'microphone',
        label: 'Micrófono',
        status: 'attention',
        summary: 'Uso detectado',
        detail: 'obs64.exe',
        source: 'HKCU ConsentStore',
        timestamp: '2026-12-15T12:01:00.000Z',
      },
    ],
    sensitiveApps: [
      {
        id: 'obs',
        appName: 'obs64.exe',
        sensor: 'microphone',
        lastAccessedAt: '2026-12-15T12:01:00.000Z',
        currentlyInUse: true,
        source: 'HKCU ConsentStore',
        statusNote: 'Uso activo detectado',
      },
    ],
  });

  assert.equal(attention.overallStatus, 'attention_needed');
  assert.equal(attention.attentionCount, 1);
  assert.ok(attention.recommendations.length >= 1);
});

test('mergeOrDeduplicateAlarms groups repeated alerts and respects resolved cooldown', () => {
  const c1: SmartAlarmCandidate = {
    fingerprint: 'defender-rtp-off',
    eventName: 'Protección en tiempo real desactivada',
    timestamp: '2026-12-15T12:00:00.000Z',
    priority: 'CRÍTICA',
    source: 'defender',
    sourceLabel: 'Microsoft Defender',
    description: 'RealTimeProtectionEnabled = false',
    attentionReason: 'El equipo queda expuesto sin inspección antivirus.',
    recommendation: 'Activa Protección contra virus y amenazas en Seguridad de Windows.',
  };

  const first = mergeOrDeduplicateAlarms([], [c1]);
  assert.equal(first.alerts.length, 1);
  assert.equal(first.newlyTriggered.length, 1);
  assert.equal(first.alerts[0].occurrences, 1);

  // Repeat of same active alert increments occurrences instead of duplicating
  const second = mergeOrDeduplicateAlarms(first.alerts, [
    { ...c1, timestamp: '2026-12-15T12:00:30.000Z' },
  ]);
  assert.equal(second.alerts.length, 1);
  assert.equal(second.newlyTriggered.length, 0);
  assert.equal(second.alerts[0].occurrences, 2);

  // Marked resolved stays suppressed during 15m cooldown
  const resolved: SmartAlarmAlert[] = second.alerts.map((a) => ({
    ...a,
    status: 'resuelta',
  }));
  const third = mergeOrDeduplicateAlarms(resolved, [
    { ...c1, timestamp: '2026-12-15T12:02:00.000Z' },
  ]);
  assert.equal(third.alerts.length, 1);
  assert.equal(third.newlyTriggered.length, 0);
  assert.equal(third.alerts[0].status, 'resuelta');
});

test('mute window and priority filters calculate counts accurately', () => {
  const now = Date.parse('2026-12-15T12:00:00.000Z');
  const mutedUntil = computeMuteUntilIso(15, now);
  assert.equal(isAlarmMuted(mutedUntil, now + 60_000), true);
  assert.equal(isAlarmMuted(mutedUntil, now + 16 * 60_000), false);
  assert.equal(isAlarmMuted(null, now), false);

  const sampleAlerts: SmartAlarmAlert[] = [
    {
      id: '1',
      fingerprint: 'a',
      eventName: 'Firewall apagado',
      timestamp: '2026-12-15T12:00:00.000Z',
      firstSeenAt: '2026-12-15T12:00:00.000Z',
      lastSeenAt: '2026-12-15T12:00:00.000Z',
      priority: 'CRÍTICA',
      source: 'firewall',
      sourceLabel: 'Firewall',
      description: 'Perfil Público apagado',
      attentionReason: 'Exposición en red',
      recommendation: 'Activar firewall',
      status: 'nueva',
      occurrences: 1,
    },
    {
      id: '2',
      fingerprint: 'b',
      eventName: 'Nuevo inicio',
      timestamp: '2026-12-15T12:00:00.000Z',
      firstSeenAt: '2026-12-15T12:00:00.000Z',
      lastSeenAt: '2026-12-15T12:00:00.000Z',
      priority: 'MEDIA',
      source: 'startup_apps',
      sourceLabel: 'Inicio',
      description: 'Nueva entrada',
      attentionReason: 'Revisar',
      recommendation: 'Verificar',
      status: 'revisada',
      occurrences: 1,
    },
  ];

  assert.equal(countPendingAlarms(sampleAlerts), 1);
  assert.equal(countCriticalPendingAlarms(sampleAlerts), 1);
  assert.equal(filterAlarms(sampleAlerts, 'CRÍTICA').length, 1);
  assert.equal(filterAlarms(sampleAlerts, 'ALL', true).length, 1);
});
