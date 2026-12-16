import { useEffect, useRef, useState } from 'react';
import { Check, Loader2, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { usePrefersReducedMotion } from '../utils/usePrefersReducedMotion';
import {
  BOOT_STAGES,
  computeBootProgress,
  getBootStageIndex,
} from '../utils/analysis';

interface SplashScreenProps {
  isElectron: boolean;
  onComplete: () => void;
}

const DIGITAL_PARTICLES = [
  { id: 1, left: '10%', top: '22%', size: 'h-1 w-1', delay: 0, duration: 3.4, violet: false },
  { id: 2, left: '22%', top: '76%', size: 'h-1.5 w-1.5', delay: 0.4, duration: 4.1, violet: true },
  { id: 3, left: '34%', top: '16%', size: 'h-1 w-1', delay: 0.8, duration: 3.8, violet: false },
  { id: 4, left: '64%', top: '16%', size: 'h-1 w-1', delay: 0.2, duration: 4.2, violet: true },
  { id: 5, left: '80%', top: '70%', size: 'h-1.5 w-1.5', delay: 0.6, duration: 3.5, violet: false },
  { id: 6, left: '89%', top: '30%', size: 'h-1 w-1', delay: 1.0, duration: 3.9, violet: true },
  { id: 7, left: '16%', top: '48%', size: 'h-1 w-1', delay: 0.5, duration: 4.4, violet: false },
  { id: 8, left: '74%', top: '84%', size: 'h-1 w-1', delay: 0.3, duration: 3.7, violet: true },
];

const CIRCUIT_PATHS = [
  'M 0 185 L 250 185 L 325 260 L 515 260 L 565 310',
  'M 1440 205 L 1185 205 L 1105 285 L 915 285 L 870 330',
  'M 0 705 L 270 705 L 345 630 L 520 630 L 570 580',
  'M 1440 685 L 1165 685 L 1085 605 L 905 605 L 860 560',
  'M 210 0 L 210 115 L 285 190',
  'M 1230 900 L 1230 780 L 1150 700',
];

const DEGREE_TICKS = Array.from({ length: 24 }, (_, idx) => idx * 15);

export function SplashScreen({ isElectron, onComplete }: SplashScreenProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [progress, setProgress] = useState(0);
  const [shieldImgError, setShieldImgError] = useState(false);
  const [tasksDone, setTasksDone] = useState({
    modules: false,
    system: false,
    environment: false,
  });

  const tasksRef = useRef(tasksDone);
  tasksRef.current = tasksDone;

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    let cancelled = false;
    let completionTimeoutId = 0;
    const start = performance.now();
    const minDurationMs = 2400;

    const pause = (ms: number) =>
      new Promise<void>((resolve) => {
        window.setTimeout(resolve, ms);
      });

    const runRealInitialization = async () => {
      // 1. Validate local security configuration & storage modules
      try {
        localStorage.getItem('shieldguard_allowlist_v1');
        localStorage.getItem('shieldguard_enabled_apps_v1');
        localStorage.getItem('shieldguard_guest_session_v1');
      } catch {
        // Storage blocked/unavailable — continue safely
      }
      await pause(340);
      if (!cancelled) {
        setTasksDone((prev) => ({ ...prev, modules: true }));
      }

      // 2. Verify host runtime / desktop IPC or API health endpoint
      try {
        if (isElectron && window.shieldGuardElectron) {
          await window.shieldGuardElectron.getDesktopConfig();
        } else {
          const controller = new AbortController();
          const tid = window.setTimeout(() => controller.abort(), 1300);
          await fetch('/api/health', { signal: controller.signal }).catch(() => {});
          window.clearTimeout(tid);
        }
      } catch {
        // Offline or fallback mode stays operational
      }
      await pause(280);
      if (!cancelled) {
        setTasksDone((prev) => ({ ...prev, system: true }));
      }

      // 3. Preload shield branding & welcome skyline assets for zero-flicker transition
      await Promise.all([
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => resolve();
          img.onerror = () => resolve();
          img.src = './icon.png';
        }),
        pause(260),
      ]);
      if (!cancelled) {
        setTasksDone((prev) => ({ ...prev, environment: true }));
      }
    };

    void runRealInitialization();

    let rafId = 0;
    const tick = (now: number) => {
      if (cancelled) return;
      const t = tasksRef.current;
      const completedCount =
        Number(t.modules) + Number(t.system) + Number(t.environment);

      const nextProgress = computeBootProgress({
        elapsedMs: now - start,
        minDurationMs,
        completedCount,
        totalCount: BOOT_STAGES.length,
      });

      setProgress(nextProgress);

      if (nextProgress >= 100 && completedCount >= BOOT_STAGES.length) {
        completionTimeoutId = window.setTimeout(() => {
          if (!cancelled) onCompleteRef.current();
        }, 180);
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(completionTimeoutId);
    };
  }, [isElectron]);

  const activeStageIndex = getBootStageIndex(progress);

  return (
    <div
      data-testid="splash-screen"
      className="fixed inset-0 z-50 flex flex-col items-center justify-between overflow-hidden bg-[#020612] px-5 py-6 sm:px-8 sm:py-8 text-white"
    >
      {/* Deep obsidian backdrop + layered neon-violet & electric-cyan illumination */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(124,58,237,0.22),rgba(14,165,233,0.14)_36%,rgba(3,9,26,0.96)_66%,#020612_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-cyber-grid opacity-30 [mask-image:radial-gradient(ellipse_at_center,black_24%,transparent_76%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[44%] h-[560px] w-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-600/14 blur-[130px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[44%] h-[320px] w-[320px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-500/16 blur-[85px]"
      />

      {/* Precision HUD Corner Brackets */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-4 sm:inset-6">
        <span className="absolute left-0 top-0 h-5 w-5 border-l-2 border-t-2 border-violet-400/50 rounded-tl-sm" />
        <span className="absolute right-0 top-0 h-5 w-5 border-r-2 border-t-2 border-cyan-400/50 rounded-tr-sm" />
        <span className="absolute bottom-0 left-0 h-5 w-5 border-b-2 border-l-2 border-cyan-400/50 rounded-bl-sm" />
        <span className="absolute bottom-0 right-0 h-5 w-5 border-b-2 border-r-2 border-violet-400/50 rounded-br-sm" />
      </div>

      {/* Animated SVG circuit lines + travelling luminous pulses */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-50"
      >
        <defs>
          <linearGradient id="circuitBaseGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.08" />
            <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#A855F7" stopOpacity="0.08" />
          </linearGradient>
          <linearGradient id="circuitPulseGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0" />
            <stop offset="50%" stopColor="#67E8F9" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#C084FC" stopOpacity="0" />
          </linearGradient>
        </defs>

        <g fill="none" stroke="url(#circuitBaseGrad)" strokeWidth="1.2">
          {CIRCUIT_PATHS.map((d, i) => (
            <path key={`base-${i}`} d={d} />
          ))}
        </g>

        {!prefersReducedMotion && (
          <g fill="none" stroke="url(#circuitPulseGrad)" strokeWidth="1.8" strokeLinecap="round">
            {CIRCUIT_PATHS.slice(0, 4).map((d, i) => (
              <motion.path
                key={`pulse-${i}`}
                d={d}
                strokeDasharray="95 775"
                animate={{ strokeDashoffset: [0, -870] }}
                transition={{
                  duration: 3.3 + i * 0.45,
                  repeat: Infinity,
                  ease: 'linear',
                  delay: i * 0.3,
                }}
              />
            ))}
          </g>
        )}

        <g fill="#67E8F9">
          <circle cx="565" cy="310" r="3" opacity="0.85" />
          <circle cx="870" cy="330" r="3" opacity="0.85" />
          <circle cx="570" cy="580" r="3" opacity="0.85" />
          <circle cx="860" cy="560" r="3" opacity="0.85" />
        </g>
      </svg>

      {/* Subtle floating digital particles */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {DIGITAL_PARTICLES.map((p) => {
          const colorClass = p.violet
            ? 'bg-violet-300/75 shadow-[0_0_8px_#a78bfa]'
            : 'bg-cyan-300/75 shadow-[0_0_8px_#22d3ee]';
          return prefersReducedMotion ? (
            <span
              key={p.id}
              style={{ left: p.left, top: p.top, opacity: 0.35 }}
              className={`absolute ${p.size} rounded-full ${colorClass}`}
            />
          ) : (
            <motion.span
              key={p.id}
              style={{ left: p.left, top: p.top }}
              className={`absolute ${p.size} rounded-full ${colorClass}`}
              animate={{ y: [0, -18, 0], opacity: [0.18, 0.72, 0.18] }}
              transition={{
                duration: p.duration,
                delay: p.delay,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />
          );
        })}
      </div>

      {/* Top Engineering Header Strip */}
      <header className="relative z-10 flex w-full max-w-4xl items-center justify-between border-b border-violet-400/15 pb-3 text-[11px] font-mono tracking-[0.16em] text-slate-400 uppercase">
        <span className="text-slate-300">
          FORGE ESTUDIO <span className="text-violet-400">·</span> SECURITY ENGINE
        </span>
        <span className="text-cyan-300/90">
          {isElectron ? 'WINDOWS 10 / 11 DESKTOP' : 'REAL-TIME WEB ENGINE'}
        </span>
      </header>

      {/* Main Centered Futuristic Boot Module */}
      {(() => {
        const bootModuleContent = (
          <>
            {/* Multi-Ring Tactical HUD Shield Core */}
            <div className="relative flex h-60 w-60 sm:h-68 sm:w-68 items-center justify-center">
              {/* Precision calibrated degree reticle */}
              <svg
                aria-hidden="true"
                viewBox="0 0 280 280"
                className="absolute inset-0 h-full w-full opacity-70"
              >
                <circle
                  cx="140"
                  cy="140"
                  r="134"
                  fill="none"
                  stroke="rgba(167,139,250,0.22)"
                  strokeWidth="1"
                  strokeDasharray="2 7"
                />
                {DEGREE_TICKS.map((deg) => {
                  const rad = (deg * Math.PI) / 180;
                  const r1 = deg % 45 === 0 ? 124 : 128;
                  const r2 = 133;
                  const x1 = 140 + Math.cos(rad) * r1;
                  const y1 = 140 + Math.sin(rad) * r1;
                  const x2 = 140 + Math.cos(rad) * r2;
                  const y2 = 140 + Math.sin(rad) * r2;
                  return (
                    <line
                      key={deg}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={deg % 90 === 0 ? 'rgba(34,211,238,0.85)' : 'rgba(148,163,184,0.35)'}
                      strokeWidth={deg % 90 === 0 ? '1.8' : '1'}
                    />
                  );
                })}
              </svg>

              {/* Outer rotating violet-cyan segmented arc */}
              {prefersReducedMotion ? (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 280 280"
                  className="absolute inset-0 h-full w-full opacity-75"
                >
                  <circle
                    cx="140"
                    cy="140"
                    r="118"
                    fill="none"
                    stroke="rgba(168,85,247,0.55)"
                    strokeWidth="1.6"
                    strokeDasharray="52 135 28 135"
                    strokeLinecap="round"
                  />
                </svg>
              ) : (
                <motion.svg
                  aria-hidden="true"
                  viewBox="0 0 280 280"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 22, repeat: Infinity, ease: 'linear' }}
                  className="absolute inset-0 h-full w-full opacity-80"
                >
                  <circle
                    cx="140"
                    cy="140"
                    r="118"
                    fill="none"
                    stroke="rgba(168,85,247,0.58)"
                    strokeWidth="1.8"
                    strokeDasharray="52 135 28 135"
                    strokeLinecap="round"
                  />
                </motion.svg>
              )}

              {/* Subtle radar sweep cone inside ring */}
              {!prefersReducedMotion && (
                <motion.div
                  aria-hidden="true"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 4.5, repeat: Infinity, ease: 'linear' }}
                  className="pointer-events-none absolute inset-7 rounded-full opacity-40"
                  style={{
                    background:
                      'conic-gradient(from 0deg, rgba(34,211,238,0.28) 0deg, rgba(168,85,247,0.14) 38deg, transparent 78deg, transparent 360deg)',
                  }}
                />
              )}

              {/* Fast orbital energy ring */}
              {prefersReducedMotion ? (
                <div
                  aria-hidden="true"
                  className="absolute inset-6 rounded-full border border-cyan-400/25 border-t-cyan-300 border-r-violet-400/75 shadow-[0_0_32px_-8px_rgba(34,211,238,0.6)]"
                >
                  <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-cyan-300 shadow-[0_0_12px_#22d3ee]" />
                </div>
              ) : (
                <motion.div
                  aria-hidden="true"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 8.5, repeat: Infinity, ease: 'linear' }}
                  className="absolute inset-6 rounded-full border border-cyan-400/25 border-t-cyan-300 border-r-violet-400/75 shadow-[0_0_32px_-8px_rgba(34,211,238,0.6)]"
                >
                  <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-cyan-300 shadow-[0_0_12px_#22d3ee]" />
                </motion.div>
              )}

              {/* Inner counter-rotating orbital ring */}
              {prefersReducedMotion ? (
                <div
                  aria-hidden="true"
                  className="absolute inset-11 rounded-full border border-violet-500/30 border-b-violet-300 border-l-cyan-400/65"
                >
                  <span className="absolute -bottom-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-violet-300 shadow-[0_0_10px_#c084fc]" />
                </div>
              ) : (
                <motion.div
                  aria-hidden="true"
                  animate={{ rotate: -360 }}
                  transition={{ duration: 6.2, repeat: Infinity, ease: 'linear' }}
                  className="absolute inset-11 rounded-full border border-violet-500/30 border-b-violet-300 border-l-cyan-400/65"
                >
                  <span className="absolute -bottom-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-violet-300 shadow-[0_0_10px_#c084fc]" />
                </motion.div>
              )}

              {/* Glass & brushed dark titanium reflection disc */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute flex h-40 w-40 sm:h-44 sm:w-44 items-center justify-center overflow-hidden rounded-full border border-white/15 bg-gradient-to-b from-violet-400/15 via-[#07122B]/90 to-[#020612]/95 backdrop-blur-md shadow-[inset_0_1px_22px_rgba(168,85,247,0.38),0_0_34px_-8px_rgba(56,189,248,0.45)]"
              >
                {!prefersReducedMotion && (
                  <motion.div
                    animate={{ x: ['-150%', '190%'] }}
                    transition={{
                      duration: 2.6,
                      repeat: Infinity,
                      repeatDelay: 1.2,
                      ease: 'easeInOut',
                    }}
                    className="pointer-events-none absolute inset-y-0 w-14 -skew-x-20 bg-gradient-to-r from-transparent via-white/18 to-transparent"
                  />
                )}
              </div>

              {/* Central luminous aura */}
              {prefersReducedMotion ? (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute h-24 w-24 rounded-full bg-cyan-400/30 blur-2xl"
                />
              ) : (
                <motion.div
                  aria-hidden="true"
                  animate={{ opacity: [0.45, 0.9, 0.45], scale: [0.94, 1.08, 0.94] }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                  className="pointer-events-none absolute h-24 w-24 rounded-full bg-cyan-400/35 blur-2xl"
                />
              )}

              {/* Metallic silver/black ShieldGuard AI emblem */}
              {!shieldImgError ? (
                <img
                  src="./icon.png"
                  alt="ShieldGuard AI"
                  referrerPolicy="no-referrer"
                  onError={() => setShieldImgError(true)}
                  className="relative z-10 h-36 w-36 sm:h-40 sm:w-40 object-contain drop-shadow-[0_0_34px_rgba(56,189,248,0.85)]"
                />
              ) : (
                <div className="relative z-10 flex h-28 w-28 items-center justify-center rounded-2xl border border-cyan-400/40 bg-[#06142C]">
                  <ShieldCheck className="h-14 w-14 text-cyan-300" />
                </div>
              )}
            </div>

            {/* Metallic Silver & Luminous Typography */}
            <h1 className="mt-2 bg-gradient-to-b from-white via-slate-100 to-slate-300 bg-clip-text text-3xl sm:text-4xl font-bold tracking-[0.2em] text-transparent drop-shadow-[0_0_24px_rgba(167,139,250,0.45)]">
              SHIELDGUARD AI
            </h1>
            <p className="mt-2 text-xs sm:text-sm font-medium tracking-wide text-slate-300">
              Inicializando motor de defensa inteligente en tiempo real...
            </p>

            {/* Glassmorphic Telemetry Progress Deck */}
            <div className="relative mt-6 w-full overflow-hidden rounded-2xl border border-violet-400/35 bg-[#050B1D]/85 px-5 py-5 sm:px-6 backdrop-blur-xl shadow-[0_0_48px_-14px_rgba(139,92,246,0.5),0_12px_36px_-18px_rgba(14,165,233,0.45)]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-violet-400 to-cyan-400/80"
              />

              <div className="flex items-center justify-between gap-4 text-xs sm:text-sm">
                <span className="font-medium text-slate-100 truncate">
                  {BOOT_STAGES[activeStageIndex]?.label}
                </span>
                <span className="font-mono tabular-nums font-bold text-cyan-300 shrink-0">
                  {progress}%
                </span>
              </div>

              {/* Multi-stop Neon Violet -> Cyan Progress Bar */}
              <div
                role="progressbar"
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Progreso de inicialización"
                className="relative mt-3 h-2.5 w-full overflow-hidden rounded-full border border-violet-400/30 bg-[#081229]"
              >
                <div
                  className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-violet-500 via-sky-400 to-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.95)]"
                  style={{ width: `${progress}%` }}
                >
                  {!prefersReducedMotion && (
                    <motion.div
                      aria-hidden="true"
                      animate={{ x: ['-100%', '220%'] }}
                      transition={{ duration: 1.15, repeat: Infinity, ease: 'linear' }}
                      className="h-full w-1/2 bg-gradient-to-r from-transparent via-white/50 to-transparent"
                    />
                  )}
                </div>
              </div>

              {/* Real Initialization Task Indicators */}
              <ul
                aria-label="Estado de inicialización"
                className="mt-4 grid grid-cols-1 gap-2.5 border-t border-violet-400/15 pt-4 sm:grid-cols-3 text-left sm:text-center"
              >
                {BOOT_STAGES.map((stage, idx) => {
                  const completed =
                    (stage.id === 'modules' && tasksDone.modules && progress >= 35) ||
                    (stage.id === 'system' && tasksDone.system && progress >= 70) ||
                    (stage.id === 'environment' && tasksDone.environment && progress >= 98);
                  const active = activeStageIndex === idx && !completed;
                  return (
                    <li
                      key={stage.id}
                      className={`flex items-center sm:justify-center gap-2 text-xs ${
                        completed
                          ? 'text-cyan-300 font-medium'
                          : active
                            ? 'text-white font-medium'
                            : 'text-slate-400'
                      }`}
                    >
                      {completed ? (
                        <Check className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                      ) : active ? (
                        <Loader2
                          className={`h-3.5 w-3.5 shrink-0 text-violet-300 ${
                            prefersReducedMotion ? '' : 'animate-spin'
                          }`}
                        />
                      ) : (
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-slate-700" />
                      )}
                      <span className="whitespace-nowrap">{stage.label}</span>
                    </li>
                  );
                })}
              </ul>

              {/* Active Security Subsystems Summary */}
              <div className="mt-3.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-sky-400/10 pt-3 font-mono text-[10px] tracking-wider text-slate-400 uppercase">
                <span className={tasksDone.modules ? 'text-violet-300' : ''}>
                  ShieldBot AI
                </span>
                <span aria-hidden="true" className="text-slate-600">•</span>
                <span className={tasksDone.system ? 'text-cyan-300' : ''}>
                  Ghost Mode
                </span>
                <span aria-hidden="true" className="text-slate-600">•</span>
                <span className={tasksDone.environment ? 'text-emerald-300' : ''}>
                  Smart Alarm
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onCompleteRef.current()}
              className="mt-5 min-h-[40px] rounded-xl border border-violet-400/30 bg-[#060E22]/85 px-6 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-400/60 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              Omitir
            </button>
          </>
        );

        const wrapperClass = 'relative z-10 flex w-full max-w-xl flex-col items-center text-center';
        return prefersReducedMotion ? (
          <div className={wrapperClass}>{bootModuleContent}</div>
        ) : (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className={wrapperClass}
          >
            {bootModuleContent}
          </motion.div>
        );
      })()}

      {/* Subtle Footer Attribution */}
      <footer className="relative z-10 text-[11px] tracking-wide text-slate-500">
        Forge Estudio · @forgestudioAI1
      </footer>
    </div>
  );
}
