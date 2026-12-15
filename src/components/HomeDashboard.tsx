import {
  AlertTriangle,
  Biohazard,
  Bot,
  CheckCircle2,
  Globe,
  Rocket,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  computeShieldPosture,
  MONITORED_APPS,
  type ScanHistoryItem,
} from '../utils/analysis';

interface HomeDashboardProps {
  counts: Record<'TOTAL' | 'SEGURO' | 'SOSPECHOSO' | 'PELIGRO', number>;
  autoShield: boolean;
  isScanning: boolean;
  countdownSec: number;
  latestScan: ScanHistoryItem | null;
  history: ScanHistoryItem[];
  enabledApps: string[];
  allowlist: string[];
  onQuickScreenScan: () => void;
  onUploadClick: () => void;
  onTestPhishing: () => void;
  onToggleAutoShield: () => void;
  onOpenAnalyzerTab: () => void;
  onOpenAssistantTab: () => void;
  onOpenHistoryTab: () => void;
  onSelectHistoryItem: (item: ScanHistoryItem) => void;
}

export function HomeDashboard({
  counts,
  autoShield,
  isScanning,
  countdownSec,
  latestScan,
  history,
  enabledApps,
  allowlist,
  onQuickScreenScan,
  onUploadClick,
  onTestPhishing,
  onToggleAutoShield,
  onOpenAnalyzerTab,
  onOpenAssistantTab,
  onOpenHistoryTab,
  onSelectHistoryItem,
}: HomeDashboardProps) {
  const posture = computeShieldPosture({
    autoShield,
    enabledAppsCount: enabledApps.length,
    totalAppsCount: MONITORED_APPS.length,
    allowlistCount: allowlist.length,
  });

  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset =
    ringCircumference - (posture.percentage / 100) * ringCircumference;

  const appsPct = Math.round((enabledApps.length / MONITORED_APPS.length) * 100);
  const allowPct = Math.min(100, Math.round((allowlist.length / 5) * 100));

  return (
    <div className="space-y-5">
      {/* 4-column KPI Strip with luminous cyan/violet edge accents */}
      <section
        aria-label="Resumen de protección"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="relative overflow-hidden flex min-h-[88px] items-center gap-4 rounded-2xl border border-cyan-400/35 bg-[#0A1428]/78 px-4 py-4 backdrop-blur-xl shadow-[0_0_26px_-10px_rgba(34,211,238,0.45),0_8px_28px_-14px_rgba(139,92,246,0.4)] transition-colors hover:border-cyan-300/60">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/80 to-transparent" />
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-sky-400/45 bg-sky-500/15 text-sky-400 shadow-[0_0_16px_-4px_rgba(56,189,248,0.5)]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-slate-300">Amenazas Bloqueadas</p>
            <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-white">
              {counts.PELIGRO}
            </p>
          </div>
        </div>

        <div className="relative overflow-hidden flex min-h-[88px] items-center gap-4 rounded-2xl border border-violet-400/35 bg-[#0A1428]/78 px-4 py-4 backdrop-blur-xl shadow-[0_0_26px_-10px_rgba(139,92,246,0.45),0_8px_28px_-14px_rgba(244,63,94,0.35)] transition-colors hover:border-violet-300/60">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/80 to-transparent" />
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-rose-400/45 bg-rose-500/15 text-rose-400 shadow-[0_0_16px_-4px_rgba(244,63,94,0.45)]">
            <Biohazard className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-slate-300">Pantallas Analizadas</p>
            <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-white">
              {counts.TOTAL}
            </p>
          </div>
        </div>

        <div className="relative overflow-hidden flex min-h-[88px] items-center gap-4 rounded-2xl border border-amber-400/35 bg-[#0A1428]/78 px-4 py-4 backdrop-blur-xl shadow-[0_0_26px_-10px_rgba(251,191,36,0.35),0_8px_28px_-14px_rgba(139,92,246,0.35)] transition-colors hover:border-amber-300/60">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/75 to-transparent" />
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-amber-400/45 bg-amber-500/15 text-amber-400 shadow-[0_0_16px_-4px_rgba(251,191,36,0.45)]">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-slate-300">Riesgos Detectados</p>
            <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-white">
              {counts.SOSPECHOSO}
            </p>
          </div>
        </div>

        <div className="relative overflow-hidden flex min-h-[88px] items-center gap-4 rounded-2xl border border-violet-400/45 bg-[#0A1428]/78 px-4 py-4 backdrop-blur-xl shadow-[0_0_28px_-10px_rgba(167,139,250,0.55)] transition-colors hover:border-violet-300/75">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/90 to-transparent" />
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-violet-400/50 bg-violet-500/20 text-violet-300 shadow-[0_0_16px_-4px_rgba(167,139,250,0.6)]">
            <Rocket className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-slate-300">Rendimiento del Escudo</p>
            <p className="mt-0.5 truncate text-xl font-bold tracking-tight text-white">
              {posture.label}
            </p>
          </div>
        </div>
      </section>

      {/* Main 2-column grid matching original balanced proportions */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* Left 8-column Primary Stack */}
        <div className="space-y-5 lg:col-span-8">
          {/* Hero Protection Card with Shield Emblem anchored INSIDE & BEHIND text */}
          <section className="relative overflow-hidden rounded-2xl border border-violet-400/45 bg-gradient-to-br from-[#0B1732]/92 via-[#081228]/88 to-[#130E34]/92 p-6 backdrop-blur-xl shadow-[0_0_42px_-14px_rgba(139,92,246,0.55),0_18px_46px_-18px_rgba(34,211,238,0.55)]">
            {/* Luminous top & bottom border accents */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-cyan-400/60 via-violet-400 to-sky-400/70" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-violet-400/50 to-transparent" />

            {/* Background Shield Emblem inside this single card behind all text & controls */}
            <div
              aria-hidden="true"
              className="pointer-events-none select-none absolute -right-4 -bottom-4 sm:right-2 sm:bottom-1 z-0 flex h-64 w-64 sm:h-72 sm:w-72 items-center justify-center"
            >
              <div className="absolute inset-4 rounded-full bg-gradient-to-tr from-sky-500/35 via-violet-500/30 to-cyan-400/30 blur-3xl" />
              <div className="absolute inset-6 rounded-full border border-cyan-400/20" />
              <div className="absolute inset-12 rounded-full border border-violet-400/25" />
              <img
                src="./icon.png"
                alt=""
                className="relative h-52 w-52 sm:h-60 sm:w-60 object-contain opacity-90 drop-shadow-[0_0_34px_rgba(56,189,248,0.7)]"
              />
            </div>
            {/* Seamless full-card readability feathering */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-r from-[#081228]/85 via-[#081228]/25 to-transparent"
            />

            {/* Foreground Content (sits cleanly in front of the shield artwork) */}
            <div className="relative z-10">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
                  <Zap className="h-4 w-4 text-cyan-400" />
                  <span>Modo de Protección</span>
                </div>

                <div className="flex items-center gap-2 rounded-full border border-sky-400/25 bg-[#060E22]/75 px-3 py-1 text-xs font-medium text-slate-300 backdrop-blur-md">
                  <span className="text-slate-400">Estado:</span>
                  <span className="font-semibold text-white">
                    {isScanning
                      ? 'Analizando'
                      : autoShield
                        ? `En Tiempo Real (${countdownSec}s)`
                        : 'En Tiempo Real'}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`h-2.5 w-2.5 rounded-full ${
                      isScanning
                        ? 'bg-sky-400'
                        : 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                    }`}
                  />
                </div>
              </div>

              <h2 className="mt-3 max-w-xl text-xl sm:text-2xl font-bold tracking-tight text-white text-balance drop-shadow-[0_2px_10px_rgba(3,8,22,0.85)]">
                Escudo Anti-Estafas y Phishing en Tiempo Real
              </h2>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onQuickScreenScan}
                  disabled={isScanning}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-[0_0_24px_-4px_rgba(34,211,238,0.8)] transition-all hover:brightness-110 disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{isScanning ? 'Analizando...' : 'Análisis Rápido'}</span>
                </button>

                <button
                  type="button"
                  onClick={onUploadClick}
                  disabled={isScanning}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/35 bg-[#0B1732]/85 px-3 py-2 text-xs font-medium text-slate-100 backdrop-blur-md transition-colors hover:border-cyan-400/60 hover:bg-[#132544] disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <Search className="h-3.5 w-3.5 text-sky-400" />
                  <span>Subir Captura</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenAnalyzerTab}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/35 bg-[#0B1732]/85 px-3 py-2 text-xs font-medium text-slate-100 backdrop-blur-md transition-colors hover:border-cyan-400/60 hover:bg-[#132544] whitespace-nowrap shrink-0"
                >
                  <Globe className="h-3.5 w-3.5 text-sky-400" />
                  <span>Protección Web</span>
                </button>

                <button
                  type="button"
                  onClick={onTestPhishing}
                  disabled={isScanning}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/35 bg-[#0B1732]/85 px-3 py-2 text-xs font-medium text-slate-100 backdrop-blur-md transition-colors hover:border-amber-400/60 hover:bg-[#132544] disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
                  <span>Probar Phishing</span>
                </button>
              </div>

              <p className="mt-4 max-w-lg text-xs leading-relaxed text-slate-200/90 drop-shadow-[0_1px_6px_rgba(3,8,22,0.9)]">
                Analiza pantallas, enlaces web y mensajes sospechosos para mantenerte a salvo de estafas, robo de contraseñas y phishing. Atajos: <span className="font-mono text-cyan-300">Ctrl+Shift+S</span> o <span className="font-mono text-cyan-300">Ctrl+V</span>.
              </p>

              {/* Bottom Toggle Row inside Hero Card */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-violet-400/30 bg-[#060F24]/82 px-4 py-3.5 backdrop-blur-md shadow-[0_0_24px_-12px_rgba(139,92,246,0.45)]">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-400/30 bg-sky-500/15 text-cyan-300">
                    <Zap className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      ShieldGuard AI Activado
                    </h3>
                    <p className="text-xs text-slate-300/80">
                      Escudo automático inteligente cada 20s para navegadores y mensajería ({enabledApps.length} activas)
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={autoShield}
                  aria-label="Activar Escudo Automático Inteligente"
                  onClick={onToggleAutoShield}
                  className={`relative inline-flex h-7 w-13 shrink-0 items-center rounded-full border transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
                    autoShield
                      ? 'border-cyan-300 bg-gradient-to-r from-cyan-400 to-violet-500 shadow-[0_0_18px_rgba(34,211,238,0.65)]'
                      : 'border-slate-700 bg-slate-800'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                      autoShield ? 'translate-x-7' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </section>

          {/* Bottom-left Recent Activity Card */}
          <section className="relative overflow-hidden rounded-2xl border border-violet-400/30 bg-[#0A1428]/78 p-5 backdrop-blur-xl shadow-[0_0_30px_-14px_rgba(139,92,246,0.4),0_10px_30px_-16px_rgba(14,165,233,0.35)]">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-sky-400/75 to-transparent" />
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Shield className="h-4 w-4 text-sky-400" />
                <h2 className="text-base font-semibold text-white">Actividad Reciente</h2>
              </div>
              <button
                type="button"
                onClick={onOpenHistoryTab}
                className="text-xs font-medium text-sky-400 transition-colors hover:text-cyan-300"
              >
                Ver historial completo →
              </button>
            </div>

            {history.length === 0 ? (
              <div className="mt-4 flex items-center justify-between gap-4 rounded-xl border border-sky-400/15 bg-[#071021]/75 px-4 py-3.5">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                  <div>
                    <p className="text-sm font-medium text-white">
                      Sistema preparado y sin alertas activas
                    </p>
                    <p className="text-xs text-slate-400">
                      Todo está en orden. Ejecuta un análisis rápido o consulta al asistente IA.
                    </p>
                  </div>
                </div>
                <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-400">
                  <span>Listo</span>
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                </span>
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-sky-400/10 border-t border-sky-400/15">
                {history.slice(0, 3).map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onSelectHistoryItem(item)}
                      className="flex w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-sky-500/5 px-2 rounded-lg"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {item.nivel_riesgo === 'SEGURO' ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                        ) : item.nivel_riesgo === 'SOSPECHOSO' ? (
                          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                        ) : (
                          <ShieldAlert className="h-4 w-4 shrink-0 text-red-400" />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-white">
                            {item.titulo}
                          </p>
                          <p className="truncate text-xs text-slate-400">
                            {item.sourceLabel}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-xs font-mono tabular-nums">
                        <span className="text-slate-400">{item.timestamp}</span>
                        <span
                          className={`h-2 w-2 rounded-full ${
                            item.nivel_riesgo === 'PELIGRO'
                              ? 'bg-red-400'
                              : item.nivel_riesgo === 'SOSPECHOSO'
                                ? 'bg-amber-400'
                                : 'bg-emerald-400'
                          }`}
                        />
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right 4-column Stack */}
        <aside className="space-y-5 lg:col-span-4">
          {/* Top-right: Última Amenaza / Veredicto Card */}
          <section className="relative overflow-hidden rounded-2xl border border-violet-400/35 bg-[#0A1428]/78 p-5 backdrop-blur-xl shadow-[0_0_30px_-14px_rgba(139,92,246,0.45),0_10px_30px_-16px_rgba(14,165,233,0.4)]">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/80 to-transparent" />
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-sky-400" />
                <h2 className="text-sm font-semibold text-white">Última Amenaza</h2>
              </div>
              <button
                type="button"
                onClick={() =>
                  latestScan ? onSelectHistoryItem(latestScan) : onOpenHistoryTab()
                }
                className="text-xs font-medium text-sky-400 hover:text-cyan-300"
              >
                Ver detalles →
              </button>
            </div>

            {latestScan ? (
              <div className="mt-4 flex items-start gap-3">
                <div
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                    latestScan.nivel_riesgo === 'PELIGRO'
                      ? 'bg-red-500/20 text-red-400'
                      : latestScan.nivel_riesgo === 'SOSPECHOSO'
                        ? 'bg-amber-500/20 text-amber-400'
                        : 'bg-emerald-500/20 text-emerald-400'
                  }`}
                >
                  {latestScan.nivel_riesgo === 'SEGURO' ? (
                    <CheckCircle2 className="h-5 w-5" />
                  ) : latestScan.nivel_riesgo === 'SOSPECHOSO' ? (
                    <AlertTriangle className="h-5 w-5" />
                  ) : (
                    <ShieldAlert className="h-5 w-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">{latestScan.titulo}</p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {latestScan.nivel_riesgo} · {latestScan.confianza}% confianza
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-4 flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">
                    No se detectaron amenazas
                  </p>
                  <p className="text-xs text-slate-400">Tu sistema está seguro.</p>
                </div>
              </div>
            )}

            {/* Glowing cyan pulse waveform accent matching reference */}
            <svg
              viewBox="0 0 320 42"
              className="mt-4 h-10 w-full overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="pulseWave" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.15" />
                  <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.15" />
                </linearGradient>
              </defs>
              <path
                d="M 0 30 L 115 30 L 128 24 L 140 33 L 154 27 L 172 30 L 205 30 L 218 22 L 230 8 L 242 35 L 256 26 L 270 30 L 320 30"
                fill="none"
                stroke="url(#pulseWave)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </section>

          {/* Bottom-right: Protection Coverage Ring + ShieldBot AI Quick Launch */}
          <section className="relative overflow-hidden rounded-2xl border border-violet-400/35 bg-[#0A1428]/78 p-5 backdrop-blur-xl shadow-[0_0_30px_-14px_rgba(139,92,246,0.45),0_10px_30px_-16px_rgba(14,165,233,0.4)]">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/80 to-transparent" />
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-sky-400" />
              <h2 className="text-sm font-semibold text-white">Cobertura del Escudo</h2>
            </div>

            <div className="mt-4 flex items-center gap-5">
              {/* Circular Donut Ring */}
              <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
                <svg className="h-24 w-24 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                  <circle
                    cx="50"
                    cy="50"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(56, 189, 248, 0.14)"
                    strokeWidth="8"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r={ringRadius}
                    fill="none"
                    stroke="#22D3EE"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringDashOffset}
                  />
                </svg>
                <span className="absolute font-mono text-xl font-bold tabular-nums text-white">
                  {posture.percentage}%
                </span>
              </div>

              {/* Real App Coverage Bars */}
              <div className="min-w-0 flex-1 space-y-3 text-xs">
                <div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Apps Vigiladas</span>
                    <span className="font-mono font-semibold text-white tabular-nums">
                      {enabledApps.length} / {MONITORED_APPS.length}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-sky-500"
                      style={{ width: `${appsPct}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Lista Segura</span>
                    <span className="font-mono font-semibold text-white tabular-nums">
                      {allowlist.length} dominios
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-sky-400 to-blue-500"
                      style={{ width: `${allowPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenAssistantTab}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-sky-400/35 bg-sky-500/15 px-4 py-2.5 text-xs font-semibold text-sky-300 transition-colors hover:bg-sky-500/25"
            >
              <Bot className="h-4 w-4" />
              <span>Consultar a ShieldBot AI</span>
            </button>
          </section>
        </aside>
      </div>
    </div>
  );
}
