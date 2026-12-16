export type GhostCheckStatus = 'verified_ok' | 'attention' | 'unavailable';

export type GhostCheckCategory =
  | 'camera'
  | 'microphone'
  | 'location'
  | 'privacy_setting'
  | 'system';

export interface GhostPrivacyCheck {
  id: string;
  category: GhostCheckCategory;
  label: string;
  status: GhostCheckStatus;
  summary: string;
  detail: string;
  source: string;
  timestamp: string;
}

export interface GhostSensitiveAppRecord {
  id: string;
  appName: string;
  sensor: 'camera' | 'microphone' | 'location';
  lastAccessedAt: string | null;
  currentlyInUse: boolean;
  source: string;
  statusNote: string;
}

export interface GhostModeReport {
  executedAt: string;
  environment: 'windows_electron' | 'web_preview';
  overallStatus: 'protected' | 'attention_needed' | 'partial_verification';
  verifiedCount: number;
  attentionCount: number;
  unavailableCount: number;
  checks: GhostPrivacyCheck[];
  sensitiveApps: GhostSensitiveAppRecord[];
  recommendations: string[];
}

export type AlarmPriority = 'CRÍTICA' | 'ALTA' | 'MEDIA' | 'INFORMATIVA';

export type AlarmStatus = 'nueva' | 'revisada' | 'resuelta';

export type SmartAlarmSource =
  | 'defender'
  | 'firewall'
  | 'event_log'
  | 'privacy_access'
  | 'startup_apps'
  | 'watched_folders'
  | 'system_health';

export interface SmartAlarmCandidate {
  fingerprint: string;
  eventName: string;
  timestamp: string;
  priority: AlarmPriority;
  source: SmartAlarmSource;
  sourceLabel: string;
  description: string;
  attentionReason: string;
  recommendation: string;
}

export interface SmartAlarmAlert extends SmartAlarmCandidate {
  id: string;
  status: AlarmStatus;
  occurrences: number;
  firstSeenAt: string;
  lastSeenAt: string;
}

export interface SmartAlarmCheckOutcome {
  source: SmartAlarmSource;
  label: string;
  status: 'ok' | 'alert' | 'unavailable';
  detail: string;
  checkedAt: string;
}

export interface SmartAlarmSweepResult {
  checkedAt: string;
  environment: 'windows_electron' | 'web_preview';
  monitoringModeLabel: string;
  nextStateSnapshot: Record<string, unknown>;
  outcomes: SmartAlarmCheckOutcome[];
  candidates: SmartAlarmCandidate[];
}

export interface SmartAlarmSettings {
  enabled: boolean;
  intervalSec: number;
  soundEnabled: boolean;
  nativeNotifications: boolean;
  mutedUntil: string | null;
  watchedFolders: string[];
  enabledSources: Record<SmartAlarmSource, boolean>;
}

export const DEFAULT_SMART_ALARM_SETTINGS: SmartAlarmSettings = {
  enabled: true,
  intervalSec: 30,
  soundEnabled: false,
  nativeNotifications: true,
  mutedUntil: null,
  watchedFolders: [],
  enabledSources: {
    defender: true,
    firewall: true,
    event_log: true,
    privacy_access: true,
    startup_apps: true,
    watched_folders: true,
    system_health: true,
  },
};

export const SMART_ALARM_SOURCE_LABELS: Record<SmartAlarmSource, string> = {
  defender: 'Microsoft Defender Antivirus',
  firewall: 'Firewall de Windows',
  event_log: 'Registro de Eventos de Windows',
  privacy_access: 'Accesos a Cámara y Micrófono',
  startup_apps: 'Aplicaciones de Inicio',
  watched_folders: 'Carpetas Vigiladas por el Usuario',
  system_health: 'Integridad del Entorno',
};

const RESOLVED_COOLDOWN_MS = 15 * 60 * 1000;

export function summarizeGhostReport(input: {
  executedAt: string;
  environment: 'windows_electron' | 'web_preview';
  checks: GhostPrivacyCheck[];
  sensitiveApps: GhostSensitiveAppRecord[];
  recommendations?: string[];
}): GhostModeReport {
  let verifiedCount = 0;
  let attentionCount = 0;
  let unavailableCount = 0;

  for (const check of input.checks) {
    if (check.status === 'verified_ok') verifiedCount += 1;
    else if (check.status === 'attention') attentionCount += 1;
    else unavailableCount += 1;
  }

  const activeSensors = input.sensitiveApps.filter((a) => a.currentlyInUse).length;
  const overallStatus: GhostModeReport['overallStatus'] =
    attentionCount > 0 || activeSensors > 0
      ? 'attention_needed'
      : unavailableCount > 0
        ? 'partial_verification'
        : 'protected';

  const recommendations = [...(input.recommendations ?? [])];
  if (recommendations.length === 0) {
    if (activeSensors > 0) {
      recommendations.push(
        'Hay un sensor activo en este momento. Confirma en Privacidad de Windows si reconoces la aplicación que lo usa.',
      );
    }
    if (unavailableCount > 0 && input.environment === 'web_preview') {
      recommendations.push(
        'Ejecuta ShieldGuardAI.exe en Windows 10/11 para auditar el Registro de Windows (CapabilityAccessManager) y procesos locales.',
      );
    }
    if (recommendations.length === 0) {
      recommendations.push(
        'Mantén los permisos de cámara, micrófono y ubicación limitados solo a aplicaciones de confianza desde Configuración de Windows.',
      );
    }
  }

  return {
    executedAt: input.executedAt,
    environment: input.environment,
    overallStatus,
    verifiedCount,
    attentionCount,
    unavailableCount,
    checks: input.checks,
    sensitiveApps: input.sensitiveApps,
    recommendations,
  };
}

export function mergeOrDeduplicateAlarms(
  existing: SmartAlarmAlert[],
  candidates: SmartAlarmCandidate[],
  maxAlerts = 80,
): { alerts: SmartAlarmAlert[]; newlyTriggered: SmartAlarmAlert[] } {
  const next = existing.map((item) => ({ ...item }));
  const newlyTriggered: SmartAlarmAlert[] = [];

  for (const candidate of candidates) {
    const activeMatchIdx = next.findIndex(
      (item) =>
        item.fingerprint === candidate.fingerprint && item.status !== 'resuelta',
    );

    if (activeMatchIdx >= 0) {
      const current = next[activeMatchIdx];
      next[activeMatchIdx] = {
        ...current,
        timestamp: candidate.timestamp,
        lastSeenAt: candidate.timestamp,
        priority: candidate.priority,
        description: candidate.description,
        attentionReason: candidate.attentionReason,
        recommendation: candidate.recommendation,
        occurrences: current.occurrences + 1,
      };
      continue;
    }

    const recentResolved = next.find((item) => {
      if (item.fingerprint !== candidate.fingerprint || item.status !== 'resuelta') {
        return false;
      }
      const prevMs = Date.parse(item.lastSeenAt || item.timestamp);
      const nextMs = Date.parse(candidate.timestamp);
      if (Number.isNaN(prevMs) || Number.isNaN(nextMs)) return false;
      return nextMs - prevMs < RESOLVED_COOLDOWN_MS;
    });

    if (recentResolved) {
      continue;
    }

    const created: SmartAlarmAlert = {
      ...candidate,
      id: `alarm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      status: 'nueva',
      occurrences: 1,
      firstSeenAt: candidate.timestamp,
      lastSeenAt: candidate.timestamp,
    };
    next.unshift(created);
    newlyTriggered.push(created);
  }

  return {
    alerts: next.slice(0, maxAlerts),
    newlyTriggered,
  };
}

export function isAlarmMuted(mutedUntil: string | null, nowMs = Date.now()): boolean {
  if (!mutedUntil) return false;
  const targetMs = Date.parse(mutedUntil);
  if (Number.isNaN(targetMs)) return false;
  return targetMs > nowMs;
}

export function computeMuteUntilIso(minutes: number, nowMs = Date.now()): string {
  const safeMinutes = Math.max(1, Math.min(24 * 60, minutes));
  return new Date(nowMs + safeMinutes * 60 * 1000).toISOString();
}

export function countPendingAlarms(alerts: SmartAlarmAlert[]): number {
  return alerts.filter((a) => a.status === 'nueva').length;
}

export function countCriticalPendingAlarms(alerts: SmartAlarmAlert[]): number {
  return alerts.filter((a) => a.status === 'nueva' && a.priority === 'CRÍTICA').length;
}

export function filterAlarms(
  alerts: SmartAlarmAlert[],
  priorityFilter: 'ALL' | AlarmPriority,
  onlyPending = false,
): SmartAlarmAlert[] {
  return alerts.filter((a) => {
    if (onlyPending && a.status !== 'nueva') return false;
    if (priorityFilter !== 'ALL' && a.priority !== priorityFilter) return false;
    return true;
  });
}

export function formatIsoToLocalTime(iso: string | null | undefined): string {
  if (!iso) return 'Sin comprobación previa';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function playSmartAlarmChime(priority: AlarmPriority): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const freqs =
      priority === 'CRÍTICA'
        ? [880, 660, 880]
        : priority === 'ALTA'
          ? [740, 587]
          : [587];

    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.06, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.13);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, freqs.length * 160 + 150);
  } catch {
    // Audio playback blocked before user gesture or unsupported
  }
}
