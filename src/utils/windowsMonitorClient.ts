import type { FirebaseProviderAvailability } from './authValidation';
import {
  summarizeGhostReport,
  type GhostModeReport,
  type GhostPrivacyCheck,
  type SmartAlarmCandidate,
  type SmartAlarmCheckOutcome,
  type SmartAlarmSettings,
  type SmartAlarmSweepResult,
} from './ghostAndAlarm';

async function probeBrowserPermission(
  name: PermissionName | 'camera' | 'microphone',
): Promise<'granted' | 'denied' | 'prompt' | 'unavailable'> {
  if (typeof navigator === 'undefined' || !navigator.permissions?.query) {
    return 'unavailable';
  }
  try {
    const res = await navigator.permissions.query({
      name: name as PermissionName,
    });
    return res.state;
  } catch {
    return 'unavailable';
  }
}

export async function executeGhostModeAudit(
  _authAvailability?: FirebaseProviderAvailability,
): Promise<GhostModeReport> {
  if (typeof window !== 'undefined' && window.shieldGuardElectron?.runGhostAudit) {
    return window.shieldGuardElectron.runGhostAudit();
  }

  const executedAt = new Date().toISOString();
  const checks: GhostPrivacyCheck[] = [];

  const [camPerm, micPerm, geoPerm, notifPerm] = await Promise.all([
    probeBrowserPermission('camera'),
    probeBrowserPermission('microphone'),
    probeBrowserPermission('geolocation'),
    probeBrowserPermission('notifications'),
  ]);

  checks.push({
    id: 'browser-camera',
    category: 'camera',
    label: 'Permiso de Cámara (Navegador)',
    status: camPerm === 'granted' ? 'attention' : camPerm === 'unavailable' ? 'unavailable' : 'verified_ok',
    summary:
      camPerm === 'granted'
        ? 'Permiso concedido en este origen'
        : camPerm === 'denied'
          ? 'Bloqueado en este navegador'
          : camPerm === 'prompt'
            ? 'Requiere confirmación explícita'
            : 'No consultable en este navegador',
    detail:
      camPerm === 'unavailable'
        ? 'Permissions API no expuso el estado de camera en este navegador.'
        : `navigator.permissions.query({ name: 'camera' }) devolvió "${camPerm}".`,
    source: 'Permissions API del navegador',
    timestamp: executedAt,
  });

  checks.push({
    id: 'browser-mic',
    category: 'microphone',
    label: 'Permiso de Micrófono (Navegador)',
    status: micPerm === 'granted' ? 'attention' : micPerm === 'unavailable' ? 'unavailable' : 'verified_ok',
    summary:
      micPerm === 'granted'
        ? 'Permiso concedido en este origen'
        : micPerm === 'denied'
          ? 'Bloqueado en este navegador'
          : micPerm === 'prompt'
            ? 'Requiere confirmación explícita'
            : 'No consultable en este navegador',
    detail:
      micPerm === 'unavailable'
        ? 'Permissions API no expuso el estado de microphone en este navegador.'
        : `navigator.permissions.query({ name: 'microphone' }) devolvió "${micPerm}".`,
    source: 'Permissions API del navegador',
    timestamp: executedAt,
  });

  checks.push({
    id: 'browser-geo',
    category: 'location',
    label: 'Permiso de Ubicación (Navegador)',
    status: geoPerm === 'granted' ? 'attention' : geoPerm === 'unavailable' ? 'unavailable' : 'verified_ok',
    summary:
      geoPerm === 'granted'
        ? 'Ubicación concedida en este origen'
        : geoPerm === 'denied'
          ? 'Bloqueado en este navegador'
          : geoPerm === 'prompt'
            ? 'Requiere confirmación explícita'
            : 'No consultable en este navegador',
    detail:
      geoPerm === 'unavailable'
        ? 'Permissions API no expuso geolocation.'
        : `navigator.permissions.query({ name: 'geolocation' }) devolvió "${geoPerm}".`,
    source: 'Permissions API del navegador',
    timestamp: executedAt,
  });

  checks.push({
    id: 'browser-secure-context',
    category: 'privacy_setting',
    label: 'Contexto Seguro Web (HTTPS / Localhost)',
    status:
      typeof window !== 'undefined' && window.isSecureContext
        ? 'verified_ok'
        : 'attention',
    summary:
      typeof window !== 'undefined' && window.isSecureContext
        ? 'Contexto seguro activo'
        : 'Contexto sin cifrado TLS',
    detail: `window.isSecureContext = ${String(typeof window !== 'undefined' ? window.isSecureContext : false)} (Notificaciones: ${notifPerm}).`,
    source: 'Web SecureContext',
    timestamp: executedAt,
  });

  // Honest Windows OS-level checks clearly marked unavailable in Web Preview
  checks.push({
    id: 'win-registry-unavailable',
    category: 'system',
    label: 'Registro Windows (CapabilityAccessManager)',
    status: 'unavailable',
    summary: 'No disponible en vista web',
    detail:
      'El navegador web no puede leer HKCU\\CapabilityAccessManager ni aplicaciones nativas de Windows. Disponible en la app ShieldGuardAI.exe.',
    source: 'Requiere Desktop Windows (.exe)',
    timestamp: executedAt,
  });

  checks.push({
    id: 'win-defender-unavailable',
    category: 'system',
    label: 'Microsoft Defender y Firewall',
    status: 'unavailable',
    summary: 'No disponible en vista web',
    detail:
      'La lectura directa de Microsoft Defender y Firewall de Windows requiere la aplicación de escritorio para Windows 10/11.',
    source: 'Requiere Desktop Windows (.exe)',
    timestamp: executedAt,
  });

  return summarizeGhostReport({
    executedAt,
    environment: 'web_preview',
    checks,
    sensitiveApps: [],
  });
}

export async function executeSmartAlarmSweep(
  prevSnapshot: Record<string, unknown>,
  settings: SmartAlarmSettings,
): Promise<SmartAlarmSweepResult> {
  if (typeof window !== 'undefined' && window.shieldGuardElectron?.runSmartAlarmSweep) {
    return window.shieldGuardElectron.runSmartAlarmSweep(prevSnapshot, {
      enabledSources: settings.enabledSources,
      watchedFolders: settings.watchedFolders,
    });
  }

  const checkedAt = new Date().toISOString();
  const outcomes: SmartAlarmCheckOutcome[] = [];
  const candidates: SmartAlarmCandidate[] = [];

  // Real browser-available telemetry checks
  if (settings.enabledSources.privacy_access) {
    const [camPerm, micPerm] = await Promise.all([
      probeBrowserPermission('camera'),
      probeBrowserPermission('microphone'),
    ]);
    const prevPerms = (prevSnapshot.browserPerms as { cam?: string; mic?: string } | undefined) || {};
    const changedToGranted =
      (prevPerms.cam && prevPerms.cam !== 'granted' && camPerm === 'granted') ||
      (prevPerms.mic && prevPerms.mic !== 'granted' && micPerm === 'granted');

    outcomes.push({
      source: 'privacy_access',
      label: 'Permisos Web de Cámara y Micrófono',
      status: changedToGranted ? 'alert' : camPerm === 'unavailable' && micPerm === 'unavailable' ? 'unavailable' : 'ok',
      detail: `Cámara: ${camPerm} · Micrófono: ${micPerm}`,
      checkedAt,
    });

    if (changedToGranted) {
      candidates.push({
        fingerprint: `web-sensor-granted-${camPerm}-${micPerm}`,
        eventName: 'Cambio de permiso de cámara o micrófono detectado en el navegador',
        timestamp: checkedAt,
        priority: 'ALTA',
        source: 'privacy_access',
        sourceLabel: 'Permissions API (Web)',
        description: `Se detectó permiso concedido en este origen (Cámara: ${camPerm}, Micrófono: ${micPerm}).`,
        attentionReason: 'Conceder acceso persistente permite que páginas del mismo origen utilicen el sensor.',
        recommendation: 'Revisa los permisos del sitio en la barra de direcciones si no estás en videollamada.',
      });
    }
    prevSnapshot = { ...prevSnapshot, browserPerms: { cam: camPerm, mic: micPerm } };
  }

  if (settings.enabledSources.system_health) {
    let apiOk = false;
    try {
      const res = await fetch('/api/health');
      apiOk = res.ok;
    } catch {
      apiOk = false;
    }
    outcomes.push({
      source: 'system_health',
      label: 'Motor Local de Seguridad (/api/health)',
      status: apiOk ? 'ok' : 'alert',
      detail: apiOk
        ? 'Servidor local operativo y respondiendo.'
        : 'El endpoint /api/health no respondió en esta comprobación.',
      checkedAt,
    });
    if (!apiOk) {
      candidates.push({
        fingerprint: 'web-api-health-unreachable',
        eventName: 'Motor backend de ShieldGuard AI sin respuesta',
        timestamp: checkedAt,
        priority: 'MEDIA',
        source: 'system_health',
        sourceLabel: 'Diagnóstico Web',
        description: 'La comprobación periódica hacia /api/health falló o agotó el tiempo de espera.',
        attentionReason: 'Los análisis avanzados de IA requieren comunicación activa con el backend.',
        recommendation: 'Verifica tu conexión o reinicia el servicio local.',
      });
    }
  }

  const winOnlySources: Array<{
    source: 'defender' | 'firewall' | 'event_log' | 'startup_apps' | 'watched_folders';
    label: string;
  }> = [
    { source: 'defender', label: 'Microsoft Defender Antivirus' },
    { source: 'firewall', label: 'Firewall de Windows' },
    { source: 'event_log', label: 'Registro de Eventos de Windows' },
    { source: 'startup_apps', label: 'Aplicaciones de Inicio' },
    { source: 'watched_folders', label: 'Carpetas Vigiladas por el Usuario' },
  ];

  for (const w of winOnlySources) {
    if (settings.enabledSources[w.source]) {
      outcomes.push({
        source: w.source,
        label: w.label,
        status: 'unavailable',
        detail: 'Requiere la app de escritorio ShieldGuardAI.exe para consultar Windows.',
        checkedAt,
      });
    }
  }

  return {
    checkedAt,
    environment: 'web_preview',
    monitoringModeLabel: 'Comprobación periódica en vista web (sensores Windows requieren .exe)',
    nextStateSnapshot: prevSnapshot,
    outcomes,
    candidates,
  };
}
