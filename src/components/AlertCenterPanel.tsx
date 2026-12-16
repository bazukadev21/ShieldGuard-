import { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  Check,
  CheckCircle2,
  FolderPlus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  countCriticalPendingAlarms,
  countPendingAlarms,
  filterAlarms,
  formatIsoToLocalTime,
  isAlarmMuted,
  SMART_ALARM_SOURCE_LABELS,
  type AlarmPriority,
  type SmartAlarmAlert,
  type SmartAlarmCheckOutcome,
  type SmartAlarmSettings,
  type SmartAlarmSource,
} from '../utils/ghostAndAlarm';
import { usePrefersReducedMotion } from '../utils/usePrefersReducedMotion';

interface AlertCenterPanelProps {
  isElectron: boolean;
  settings: SmartAlarmSettings;
  alerts: SmartAlarmAlert[];
  lastCheckedAt: string | null;
  monitoringModeLabel: string;
  lastOutcomes: SmartAlarmCheckOutcome[];
  isSweeping: boolean;
  onRunManualSweep: () => Promise<void>;
  onUpdateSettings: (updater: (prev: SmartAlarmSettings) => SmartAlarmSettings) => void;
  onMuteForMinutes: (minutes: number) => void;
  onClearMute: () => void;
  onMarkReviewed: (id: string) => void;
  onMarkResolved: (id: string) => void;
  onClearResolved: () => void;
  onSelectWatchFolder?: () => Promise<void>;
}

const PRIORITY_STYLE: Record<
  AlarmPriority,
  { badge: string; border: string; accent: string }
> = {
  CRÍTICA: {
    badge: 'border-red-500/60 bg-red-950/50 text-red-200',
    border: 'border-red-500/45',
    accent: 'text-red-300',
  },
  ALTA: {
    badge: 'border-amber-400/55 bg-amber-950/45 text-amber-200',
    border: 'border-amber-400/40',
    accent: 'text-amber-300',
  },
  MEDIA: {
    badge: 'border-cyan-400/45 bg-cyan-950/40 text-cyan-200',
    border: 'border-cyan-400/30',
    accent: 'text-cyan-300',
  },
  INFORMATIVA: {
    badge: 'border-violet-400/40 bg-violet-950/35 text-violet-200',
    border: 'border-violet-400/25',
    accent: 'text-violet-300',
  },
};

export function AlertCenterPanel({
  isElectron,
  settings,
  alerts,
  lastCheckedAt,
  monitoringModeLabel,
  lastOutcomes,
  isSweeping,
  onRunManualSweep,
  onUpdateSettings,
  onMuteForMinutes,
  onClearMute,
  onMarkReviewed,
  onMarkResolved,
  onClearResolved,
  onSelectWatchFolder,
}: AlertCenterPanelProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | AlarmPriority>('ALL');
  const [onlyPending, setOnlyPending] = useState(false);

  const pendingCount = countPendingAlarms(alerts);
  const criticalPendingCount = countCriticalPendingAlarms(alerts);
  const muted = isAlarmMuted(settings.mutedUntil);
  const filteredAlerts = filterAlarms(alerts, priorityFilter, onlyPending);

  const handleToggleSource = (source: SmartAlarmSource) => {
    onUpdateSettings((prev) => ({
      ...prev,
      enabledSources: {
        ...prev.enabledSources,
        [source]: !prev.enabledSources[source],
      },
    }));
  };

  return (
    <div data-testid="alert-center-page" className="space-y-6">
      {/* Top Smart Alarm Status & Controls Deck */}
      <section className="relative overflow-hidden rounded-2xl border border-violet-400/45 bg-gradient-to-br from-[#070415]/95 via-[#0B0822]/90 to-[#061124]/95 p-6 sm:p-8 backdrop-blur-xl shadow-[0_0_48px_-16px_rgba(139,92,246,0.55)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-violet-400/75 via-fuchsia-400/75 to-cyan-400/75"
        />

        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-violet-300">
              <ShieldAlert className="h-4 w-4 text-violet-400" />
              <span>SHIELDGUARD SMART ALARM · CENTRO DE ALERTAS</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Centro de Alertas Inteligentes
            </h2>
            <p className="text-xs sm:text-sm text-slate-300">
              Comprobación periódica automática cada{' '}
              <span className="font-mono tabular-nums font-semibold text-cyan-300">
                {settings.intervalSec} s
              </span>{' '}
              (no intercepción kernel en tiempo real) · {monitoringModeLabel}
            </p>
            <p className="text-xs text-slate-400">
              Última comprobación:{' '}
              <span className="font-mono tabular-nums text-slate-200">
                {formatIsoToLocalTime(lastCheckedAt)}
              </span>
              {muted && settings.mutedUntil ? (
                <span className="ml-2 text-amber-300">
                  · Avisos silenciados hasta {formatIsoToLocalTime(settings.mutedUntil)}
                </span>
              ) : null}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              data-testid="smart-alarm-check-now-btn"
              disabled={isSweeping}
              onClick={() => void onRunManualSweep()}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-purple-600 to-cyan-500 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-[0_0_24px_-6px_rgba(168,85,247,0.8)] transition-all hover:brightness-110 disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw
                className={`h-4 w-4 ${isSweeping && !prefersReducedMotion ? 'animate-spin' : ''}`}
              />
              <span>{isSweeping ? 'Comprobando...' : 'Comprobar Ahora'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateSettings((prev) => ({ ...prev, enabled: !prev.enabled }))
              }
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                settings.enabled
                  ? 'border-emerald-400/45 bg-emerald-950/30 text-emerald-200 hover:border-emerald-300'
                  : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500'
              }`}
            >
              {settings.enabled ? (
                <>
                  <Bell className="h-4 w-4 text-emerald-400" />
                  <span>Monitoreo Activo</span>
                </>
              ) : (
                <>
                  <BellOff className="h-4 w-4 text-slate-400" />
                  <span>Monitoreo Pausado</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Summary Counters + Mute/Audio Quick Controls */}
        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-violet-400/20 pt-5 lg:grid-cols-12 items-center">
          <div className="lg:col-span-5 grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-violet-400/20 bg-[#050311]/90 p-3">
              <p className="text-[11px] text-slate-400">Pendientes</p>
              <p className="mt-1 font-mono tabular-nums text-xl font-bold text-white">
                {pendingCount}
              </p>
            </div>
            <div className="rounded-xl border border-red-400/25 bg-[#050311]/90 p-3">
              <p className="text-[11px] text-slate-400">Críticas nuevas</p>
              <p className="mt-1 font-mono tabular-nums text-xl font-bold text-red-300">
                {criticalPendingCount}
              </p>
            </div>
            <div className="rounded-xl border border-sky-400/20 bg-[#050311]/90 p-3">
              <p className="text-[11px] text-slate-400">Historial total</p>
              <p className="mt-1 font-mono tabular-nums text-xl font-bold text-cyan-300">
                {alerts.length}
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-wrap items-center justify-start lg:justify-end gap-2">
            {muted ? (
              <button
                type="button"
                onClick={onClearMute}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/45 bg-amber-950/35 px-3 py-2 text-xs font-semibold text-amber-200 hover:border-amber-300"
              >
                <Bell className="h-3.5 w-3.5" />
                <span>Reactivar avisos</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  data-testid="smart-alarm-mute-15m"
                  onClick={() => onMuteForMinutes(15)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/30 bg-[#0D0920] px-3 py-2 text-xs font-medium text-slate-200 hover:border-violet-300"
                >
                  <BellOff className="h-3.5 w-3.5 text-violet-300" />
                  <span>Silenciar 15m</span>
                </button>
                <button
                  type="button"
                  onClick={() => onMuteForMinutes(60)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/30 bg-[#0D0920] px-3 py-2 text-xs font-medium text-slate-200 hover:border-violet-300"
                >
                  <BellOff className="h-3.5 w-3.5 text-violet-300" />
                  <span>Silenciar 1h</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() =>
                onUpdateSettings((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/25 bg-[#081226] px-3 py-2 text-xs font-medium text-slate-200 hover:border-cyan-400/50"
            >
              {settings.soundEnabled ? (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-cyan-300" />
                  <span>Sonido: Sí</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-slate-400" />
                  <span>Sonido: No</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateSettings((prev) => ({
                  ...prev,
                  nativeNotifications: !prev.nativeNotifications,
                }))
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/25 bg-[#081226] px-3 py-2 text-xs font-medium text-slate-200 hover:border-cyan-400/50"
            >
              <Bell className="h-3.5 w-3.5 text-violet-300" />
              <span>
                Notif. Windows: {settings.nativeNotifications ? 'Activadas' : 'Pausadas'}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Content Split: Alert Feed (left 7 cols) + Sources & Watched Folders (right 5 cols) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <section className="lg:col-span-7 rounded-2xl border border-violet-400/25 bg-[#070514]/88 p-6 backdrop-blur-xl">
          {/* Priority Filters Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-violet-400/15 pb-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['ALL', 'CRÍTICA', 'ALTA', 'MEDIA', 'INFORMATIVA'] as const).map((prio) => {
                const active = priorityFilter === prio;
                return (
                  <button
                    key={prio}
                    type="button"
                    onClick={() => setPriorityFilter(prio)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'border-violet-400 bg-violet-600/35 text-white'
                        : 'border-violet-400/20 bg-[#0C081E] text-slate-300 hover:border-violet-400/50'
                    }`}
                  >
                    {prio === 'ALL' ? 'TODAS' : prio}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3 text-xs">
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-slate-300">
                <input
                  type="checkbox"
                  checked={onlyPending}
                  onChange={(e) => setOnlyPending(e.target.checked)}
                  className="h-3.5 w-3.5 accent-violet-400"
                />
                <span>Solo pendientes</span>
              </label>

              {alerts.some((a) => a.status === 'resuelta') && (
                <button
                  type="button"
                  onClick={onClearResolved}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-red-300"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Limpiar resueltas</span>
                </button>
              )}
            </div>
          </div>

          {/* Alerts List */}
          {filteredAlerts.length === 0 ? (
            <div className="py-10 text-center">
              <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-400/80" />
              <p className="mt-3 text-sm font-semibold text-white">
                No hay alertas para el filtro seleccionado
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Cuando el monitor periódico detecte cambios reales o anomalías verificables aparecerán aquí con su explicación y recomendación.
              </p>
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {filteredAlerts.map((alert) => {
                const style = PRIORITY_STYLE[alert.priority];
                return (
                  <li
                    key={alert.id}
                    data-testid={`smart-alarm-item-${alert.id}`}
                    className={`rounded-xl border ${style.border} bg-[#060312]/90 p-4`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-bold tracking-wider ${style.badge}`}
                          >
                            {alert.priority}
                          </span>
                          <span className="font-mono text-[11px] text-slate-400">
                            {alert.sourceLabel} · {formatIsoToLocalTime(alert.timestamp)}
                          </span>
                          {alert.occurrences > 1 && (
                            <span className="font-mono tabular-nums text-[11px] text-violet-300">
                              ×{alert.occurrences} detecciones
                            </span>
                          )}
                        </div>
                        <h3 className="mt-2 text-sm font-bold text-white">
                          {alert.eventName}
                        </h3>
                      </div>

                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          alert.status === 'nueva'
                            ? 'border-amber-400/45 bg-amber-950/35 text-amber-200'
                            : alert.status === 'revisada'
                              ? 'border-cyan-400/40 bg-cyan-950/30 text-cyan-200'
                              : 'border-emerald-400/40 bg-emerald-950/30 text-emerald-200'
                        }`}
                      >
                        {alert.status}
                      </span>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-slate-300">
                      {alert.description}
                    </p>
                    <p className="mt-1.5 text-xs text-slate-300">
                      <span className="font-semibold text-violet-200">Por qué requiere atención:</span>{' '}
                      {alert.attentionReason}
                    </p>
                    <p className="mt-1 text-xs text-cyan-200/95">
                      <span className="font-semibold text-cyan-300">Acción recomendada:</span>{' '}
                      {alert.recommendation}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-violet-400/15 pt-3">
                      {alert.status === 'nueva' && (
                        <button
                          type="button"
                          onClick={() => onMarkReviewed(alert.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/40 bg-[#0A1830] px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:border-cyan-300"
                        >
                          <Check className="h-3 w-3" />
                          <span>Marcar revisada</span>
                        </button>
                      )}
                      {alert.status !== 'resuelta' && (
                        <button
                          type="button"
                          onClick={() => onMarkResolved(alert.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-950/35 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:border-emerald-300"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Marcar resuelta</span>
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Sources Config + Live Sweep Outcomes + Watched Folders */}
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-2xl border border-violet-400/25 bg-[#070514]/88 p-6 backdrop-blur-xl">
            <h3 className="text-base font-bold text-white">
              Sensores y Fuentes Comprobadas
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Activa o desactiva cada fuente periódica y consulta su resultado real en el último barrido.
            </p>

            <ul className="mt-4 divide-y divide-violet-400/15 border-t border-violet-400/15">
              {(Object.keys(SMART_ALARM_SOURCE_LABELS) as SmartAlarmSource[]).map((source) => {
                const enabled = settings.enabledSources[source];
                const outcome = lastOutcomes.find((o) => o.source === source);
                return (
                  <li key={source} className="py-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-100">
                        <input
                          type="checkbox"
                          checked={enabled}
                          onChange={() => handleToggleSource(source)}
                          className="h-4 w-4 accent-violet-400"
                        />
                        <span>{SMART_ALARM_SOURCE_LABELS[source]}</span>
                      </label>

                      {outcome && (
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                            outcome.status === 'ok'
                              ? 'border-emerald-400/35 bg-emerald-950/30 text-emerald-300'
                              : outcome.status === 'alert'
                                ? 'border-amber-400/45 bg-amber-950/35 text-amber-300'
                                : 'border-slate-600/50 bg-slate-900/70 text-slate-300'
                          }`}
                        >
                          {outcome.status === 'ok'
                            ? 'OK'
                            : outcome.status === 'alert'
                              ? 'Alerta'
                              : 'No disponible'}
                        </span>
                      )}
                    </div>
                    {outcome && (
                      <p className="mt-1 pl-6 text-[11px] text-slate-400">{outcome.detail}</p>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Watched Folders */}
          <section className="rounded-2xl border border-violet-400/25 bg-[#070514]/88 p-6 backdrop-blur-xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-white">Carpetas Vigiladas</h3>
              {isElectron && onSelectWatchFolder && (
                <button
                  type="button"
                  onClick={() => void onSelectWatchFolder()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/40 bg-[#0D0920] px-2.5 py-1.5 text-xs font-semibold text-violet-200 hover:border-violet-300"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  <span>Agregar</span>
                </button>
              )}
            </div>

            {!isElectron ? (
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                La inspección periódica de carpetas locales (Descargas, Documentos, etc.) está disponible en la app de escritorio Windows (<span className="font-mono text-slate-200">ShieldGuardAI.exe</span>).
              </p>
            ) : settings.watchedFolders.length === 0 ? (
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Pulsa «Agregar» para elegir carpetas que deseas vigilar periódicamente frente a nuevos ejecutables o scripts.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-violet-400/15 border-t border-violet-400/15">
                {settings.watchedFolders.map((folder) => (
                  <li key={folder} className="flex items-center justify-between gap-2 py-2 text-xs">
                    <span className="truncate font-mono text-slate-200">{folder}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          watchedFolders: prev.watchedFolders.filter((f) => f !== folder),
                        }))
                      }
                      aria-label={`Quitar ${folder}`}
                      className="text-slate-400 hover:text-red-300 shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 flex items-start gap-2 rounded-xl border border-violet-400/20 bg-[#050310]/85 p-3 text-[11px] leading-relaxed text-slate-400">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-300" />
              <span>
                Smart Alarm agrupa eventos idénticos para evitar saturación y realiza barridos cada {settings.intervalSec} s sin reemplazar un controlador antivirus en kernel.
              </span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
