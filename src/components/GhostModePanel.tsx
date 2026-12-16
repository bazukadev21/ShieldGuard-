import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ExternalLink,
  EyeOff,
  HelpCircle,
  MapPin,
  Mic,
  RefreshCw,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { WindowsPrivacySettingsTarget } from '../types/electron';
import {
  formatIsoToLocalTime,
  type GhostCheckCategory,
  type GhostModeReport,
} from '../utils/ghostAndAlarm';
import { usePrefersReducedMotion } from '../utils/usePrefersReducedMotion';

interface GhostModePanelProps {
  isElectron: boolean;
  isAuditing: boolean;
  report: GhostModeReport | null;
  onActivateGhostMode: () => Promise<void>;
  onOpenWindowsSettings?: (target: WindowsPrivacySettingsTarget) => void;
}

function getCategoryIcon(category: GhostCheckCategory) {
  switch (category) {
    case 'camera':
      return Camera;
    case 'microphone':
      return Mic;
    case 'location':
      return MapPin;
    case 'privacy_setting':
      return EyeOff;
    default:
      return Shield;
  }
}

export function GhostModePanel({
  isElectron,
  isAuditing,
  report,
  onActivateGhostMode,
  onOpenWindowsSettings,
}: GhostModePanelProps) {
  const prefersReducedMotion = usePrefersReducedMotion();

  const statusMeta = !report
    ? {
        label: 'Listo para comprobar privacidad',
        colorClass: 'text-violet-200',
        borderClass: 'border-violet-400/40',
      }
    : report.overallStatus === 'protected'
      ? {
          label: 'Privacidad verificada sin accesos activos',
          colorClass: 'text-emerald-300',
          borderClass: 'border-emerald-400/45',
        }
      : report.overallStatus === 'attention_needed'
        ? {
            label: 'Se detectaron elementos que requieren tu revisión',
            colorClass: 'text-amber-300',
            borderClass: 'border-amber-400/50',
          }
        : {
            label: 'Comprobación parcial (algunos sensores no disponibles en este entorno)',
            colorClass: 'text-cyan-300',
            borderClass: 'border-cyan-400/45',
          };

  return (
    <div data-testid="ghost-mode-page" className="space-y-6">
      {/* Main Holographic Shield Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-violet-400/45 bg-gradient-to-br from-[#060312]/95 via-[#0B0622]/90 to-[#050816]/95 p-6 sm:p-8 backdrop-blur-xl shadow-[0_0_52px_-16px_rgba(168,85,247,0.65)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-violet-500/40 via-purple-300 to-cyan-400/60"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-violet-600/20 blur-3xl"
        />

        <div className="relative z-10 flex flex-col items-start gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            {/* Holographic Ghost Shield Centerpiece */}
            <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
              <div
                aria-hidden="true"
                className="absolute inset-2 rounded-full bg-violet-500/25 blur-xl"
              />
              {!prefersReducedMotion && isAuditing ? (
                <motion.div
                  aria-hidden="true"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'linear' }}
                  className="absolute inset-0 rounded-full border-2 border-violet-400/25 border-t-violet-300 border-r-cyan-300/70"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full border border-violet-400/35"
                />
              )}

              <svg
                viewBox="0 0 80 80"
                aria-hidden="true"
                className="relative z-10 h-16 w-16 drop-shadow-[0_0_20px_rgba(168,85,247,0.85)]"
              >
                <defs>
                  <linearGradient id="ghostShieldMetal" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#E2E8F0" />
                    <stop offset="50%" stopColor="#A78BFA" />
                    <stop offset="100%" stopColor="#7C3AED" />
                  </linearGradient>
                </defs>
                <path
                  d="M40 8 L66 18 V39 C66 55 54 66 40 72 C26 66 14 55 14 39 V18 Z"
                  fill="rgba(12, 8, 34, 0.9)"
                  stroke="url(#ghostShieldMetal)"
                  strokeWidth="2.4"
                />
                <path
                  d="M40 23 C33 23 28 29 28 36 V44 L31 41 L35 45 L40 41 L45 45 L49 41 L52 44 V36 C52 29 47 23 40 23 Z"
                  fill="rgba(167, 139, 250, 0.25)"
                  stroke="#E2E8F0"
                  strokeWidth="1.6"
                />
                <circle cx="35.5" cy="34.5" r="2" fill="#C4B5FD" />
                <circle cx="44.5" cy="34.5" r="2" fill="#C4B5FD" />
              </svg>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold tracking-wider text-violet-300">
                <EyeOff className="h-4 w-4 text-violet-400" />
                <span>CENTRO DE PRIVACIDAD · WINDOWS 10 / 11</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                SHIELDGUARD GHOST MODE
              </h2>
              <p className="max-w-2xl text-xs sm:text-sm leading-relaxed text-slate-300">
                Audita permisos reales de cámara, micrófono, ubicación y configuración de privacidad disponibles en tu equipo. No modifica permisos del sistema ni oculta procesos sin tu autorización explícita.
              </p>
              <p className={`text-xs font-medium ${statusMeta.colorClass}`}>
                {statusMeta.label}
                {report ? ` · Última comprobación: ${formatIsoToLocalTime(report.executedAt)}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 shrink-0 w-full lg:w-auto">
            <button
              type="button"
              data-testid="activate-ghost-mode-btn"
              disabled={isAuditing}
              onClick={() => void onActivateGhostMode()}
              className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-5 py-3 text-xs sm:text-sm font-bold tracking-wide text-white shadow-[0_0_28px_-4px_rgba(168,85,247,0.85)] transition-all hover:brightness-110 disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw
                className={`h-4 w-4 ${isAuditing && !prefersReducedMotion ? 'animate-spin' : ''}`}
              />
              <span>{isAuditing ? 'AUDITANDO PRIVACIDAD...' : 'ACTIVAR GHOST MODE'}</span>
            </button>

            <span className="text-center lg:text-right text-[11px] text-slate-400">
              {isElectron
                ? 'Modo Nativo: Registro Windows + Defender'
                : 'Modo Web: Permisos del navegador (Windows requiere .exe)'}
            </span>
          </div>
        </div>

        {/* Metrics Summary Row */}
        {report && (
          <div className="relative z-10 mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 border-t border-violet-400/20 pt-5">
            <div className="rounded-xl border border-emerald-400/25 bg-[#070B19]/85 p-3.5">
              <p className="text-[11px] text-slate-400">Comprobadas OK</p>
              <p className="mt-1 font-mono tabular-nums text-xl font-bold text-emerald-300">
                {report.verifiedCount}
              </p>
            </div>
            <div className="rounded-xl border border-amber-400/25 bg-[#070B19]/85 p-3.5">
              <p className="text-[11px] text-slate-400">Requieren atención</p>
              <p className="mt-1 font-mono tabular-nums text-xl font-bold text-amber-300">
                {report.attentionCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-600/35 bg-[#070B19]/85 p-3.5">
              <p className="text-[11px] text-slate-400">No disponibles</p>
              <p className="mt-1 font-mono tabular-nums text-xl font-bold text-slate-200">
                {report.unavailableCount}
              </p>
            </div>
            <div className="rounded-xl border border-violet-400/25 bg-[#070B19]/85 p-3.5">
              <p className="text-[11px] text-slate-400">Apps con acceso</p>
              <p className="mt-1 font-mono tabular-nums text-xl font-bold text-violet-200">
                {report.sensitiveApps.length}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Main Audit Results Grid */}
      {!report ? (
        <section className="rounded-2xl border border-violet-400/25 bg-[#070514]/85 p-6 text-center backdrop-blur-xl">
          <ShieldCheck className="mx-auto h-9 w-9 text-violet-300" />
          <h3 className="mt-3 text-base font-bold text-white">
            Pulsa «ACTIVAR GHOST MODE» para iniciar la auditoría de privacidad
          </h3>
          <p className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-slate-400">
            ShieldGuard AI inspeccionará en tiempo real los permisos reales disponibles en este entorno, separando claramente las verificaciones completadas de cualquier sensor no accesible.
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Privacy Checks List */}
          <section className="lg:col-span-7 rounded-2xl border border-violet-400/25 bg-[#070514]/88 p-6 backdrop-blur-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-violet-400/15 pb-3.5">
              <h3 className="text-base font-bold text-white">
                Verificaciones de Privacidad y Dispositivos
              </h3>
              <span className="font-mono tabular-nums text-[11px] text-slate-400">
                {formatIsoToLocalTime(report.executedAt)}
              </span>
            </div>

            <ul className="mt-4 divide-y divide-violet-400/15">
              {report.checks.map((check) => {
                const Icon = getCategoryIcon(check.category);
                const badge =
                  check.status === 'verified_ok'
                    ? {
                        label: 'Comprobada',
                        cls: 'border-emerald-400/35 bg-emerald-950/35 text-emerald-300',
                        StatusIcon: CheckCircle2,
                      }
                    : check.status === 'attention'
                      ? {
                          label: 'Atención',
                          cls: 'border-amber-400/40 bg-amber-950/35 text-amber-300',
                          StatusIcon: AlertTriangle,
                        }
                      : {
                          label: 'No disponible',
                          cls: 'border-slate-600/50 bg-slate-900/70 text-slate-300',
                          StatusIcon: HelpCircle,
                        };
                const StatusIcon = badge.StatusIcon;

                return (
                  <li key={check.id} className="py-3.5 first:pt-1 last:pb-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white">{check.label}</p>
                          <p className="mt-0.5 text-xs font-medium text-slate-200">
                            {check.summary}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-slate-400">
                            {check.detail}
                          </p>
                          <p className="mt-1 font-mono text-[11px] text-slate-500">
                            Fuente: {check.source}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold shrink-0 ${badge.cls}`}
                      >
                        <StatusIcon className="h-3 w-3 shrink-0" />
                        <span>{badge.label}</span>
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Sensitive Apps + Recommendations + Explicit Settings Links */}
          <div className="lg:col-span-5 space-y-6">
            <section className="rounded-2xl border border-violet-400/25 bg-[#070514]/88 p-6 backdrop-blur-xl">
              <h3 className="text-base font-bold text-white">
                Aplicaciones con Acceso Detectado
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Basado en registros reales de Windows ConsentStore (cámara, micrófono y ubicación).
              </p>

              {report.sensitiveApps.length === 0 ? (
                <div className="mt-4 rounded-xl border border-violet-400/20 bg-[#05030E]/90 p-4 text-xs leading-relaxed text-slate-300">
                  {report.environment === 'web_preview'
                    ? 'No disponible desde vista web: el navegador no permite consultar aplicaciones nativas instaladas en Windows. Ejecuta ShieldGuardAI.exe para ver el historial de accesos.'
                    : 'No se detectaron aplicaciones activas usando cámara, micrófono ni ubicación en este momento.'}
                </div>
              ) : (
                <ul className="mt-4 divide-y divide-violet-400/15 border-t border-violet-400/15">
                  {report.sensitiveApps.map((appItem) => (
                    <li key={appItem.id} className="py-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-white truncate">
                          {appItem.appName}
                        </span>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${
                            appItem.currentlyInUse
                              ? 'border-amber-400/50 bg-amber-950/40 text-amber-300'
                              : 'border-slate-700 bg-slate-900/70 text-slate-300'
                          }`}
                        >
                          {appItem.currentlyInUse ? 'En uso ahora' : appItem.sensor}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {appItem.statusNote}
                        {appItem.lastAccessedAt
                          ? ` · ${formatIsoToLocalTime(appItem.lastAccessedAt)}`
                          : ''}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-2xl border border-violet-400/25 bg-[#070514]/88 p-6 backdrop-blur-xl">
              <h3 className="text-base font-bold text-white">Recomendaciones Prácticas</h3>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
                {report.recommendations.map((rec, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400" />
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>

              {isElectron && onOpenWindowsSettings && (
                <div className="mt-4 border-t border-violet-400/15 pt-4">
                  <p className="text-[11px] text-slate-400">
                    Abrir ajustes oficiales de Windows (solo bajo tu acción directa):
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenWindowsSettings('camera')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/35 bg-[#0E0922] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-violet-300 hover:text-white"
                    >
                      <Camera className="h-3 w-3 text-violet-300" />
                      <span>Cámara</span>
                      <ExternalLink className="h-3 w-3 text-slate-400" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenWindowsSettings('microphone')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/35 bg-[#0E0922] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-violet-300 hover:text-white"
                    >
                      <Mic className="h-3 w-3 text-violet-300" />
                      <span>Micrófono</span>
                      <ExternalLink className="h-3 w-3 text-slate-400" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenWindowsSettings('location')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/35 bg-[#0E0922] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-violet-300 hover:text-white"
                    >
                      <MapPin className="h-3 w-3 text-violet-300" />
                      <span>Ubicación</span>
                      <ExternalLink className="h-3 w-3 text-slate-400" />
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
