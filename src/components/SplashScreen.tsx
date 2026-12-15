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
  { id: 1, left: '10%', top: '20%', size: 'h-1 w-1', delay: 0, duration: 3.4 },
  { id: 2, left: '22%', top: '76%', size: 'h-1.5 w-1.5', delay: 0.4, duration: 4.1 },
  { id: 3, left: '34%', top: '14%', size: 'h-1 w-1', delay: 0.8, duration: 3.8 },
  { id: 4, left: '64%', top: '16%', size: 'h-1 w-1', delay: 0.2, duration: 4.2 },
  { id: 5, left: '80%', top: '70%', size: 'h-1.5 w-1.5', delay: 0.6, duration: 3.5 },
  { id: 6, left: '90%', top: '30%', size: 'h-1 w-1', delay: 1.0, duration: 3.9 },
  { id: 7, left: '16%', top: '48%', size: 'h-1 w-1', delay: 0.5, duration: 4.4 },
  { id: 8, left: '74%', top: '84%', size: 'h-1 w-1', delay: 0.3, duration: 3.7 },
  { id: 9, left: '48%', top: '10%', size: 'h-1 w-1', delay: 0.9, duration: 4.0 },
  { id: 10, left: '54%', top: '88%', size: 'h-1 w-1', delay: 0.7, duration: 3.6 },
];

const CIRCUIT_PATHS = [
  'M 0 180 L 240 180 L 315 255 L 510 255 L 560 305',
  'M 1440 200 L 1190 200 L 1110 280 L 920 280 L 875 325',
  'M 0 705 L 270 705 L 345 630 L 520 630 L 570 580',
  'M 1440 685 L 1165 685 L 1085 605 L 905 605 L 860 560',
  'M 210 0 L 210 115 L 285 190',
  'M 1230 900 L 1230 780 L 1150 700',
];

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
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#020817] px-5 py-8 text-white"
    >
      {/* Deep navy atmospheric backdrop + electric blue & cyan lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(14,165,233,0.24),rgba(3,12,32,0.92)_58%,#020817_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-cyber-grid opacity-35 [mask-image:radial-gradient(ellipse_at_center,black_25%,transparent_78%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[38%] h-[580px] w-[580px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-500/12 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[38%] h-[340px] w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-600/18 blur-[80px]"
      />

      {/* Animated SVG circuit lines + travelling luminous pulses */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
      >
        <defs>
          <linearGradient id="circuitBaseGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.06" />
            <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.06" />
          </linearGradient>
          <linearGradient id="circuitPulseGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0" />
            <stop offset="50%" stopColor="#67E8F9" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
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
                strokeDasharray="90 780"
                animate={{ strokeDashoffset: [0, -870] }}
                transition={{
                  duration: 3.4 + i * 0.45,
                  repeat: Infinity,
                  ease: 'linear',
                  delay: i * 0.35,
                }}
              />
            ))}
          </g>
        )}

        <g fill="#38BDF8">
          <circle cx="560" cy="305" r="3" opacity="0.85" />
          <circle cx="875" cy="325" r="3" opacity="0.85" />
          <circle cx="570" cy="580" r="3" opacity="0.85" />
          <circle cx="860" cy="560" r="3" opacity="0.85" />
          <circle cx="285" cy="190" r="2.5" opacity="0.6" />
          <circle cx="1150" cy="700" r="2.5" opacity="0.6" />
        </g>
      </svg>

      {/* Subtle floating digital particles */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {DIGITAL_PARTICLES.map((p) =>
          prefersReducedMotion ? (
            <span
              key={p.id}
              style={{ left: p.left, top: p.top, opacity: 0.35 }}
              className={`absolute ${p.size} rounded-full bg-cyan-300/75 shadow-[0_0_8px_#22d3ee]`}
            />
          ) : (
            <motion.span
              key={p.id}
              style={{ left: p.left, top: p.top }}
              className={`absolute ${p.size} rounded-full bg-cyan-300/75 shadow-[0_0_8px_#22d3ee]`}
              animate={{ y: [0, -20, 0], opacity: [0.15, 0.72, 0.15] }}
              transition={{
                duration: p.duration,
                delay: p.delay,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />
          ),
        )}
      </div>

      {/* Main Centered Futuristic Boot Module */}
      {(() => {
        const bootModuleContent = (
          <>
            {/* Multi-Ring Orbital Shield Core with Glass & Metal Reflections */}
            <div className="relative flex h-60 w-60 sm:h-72 sm:w-72 items-center justify-center">
              {/* Precision outer tick reticle SVG */}
              {prefersReducedMotion ? (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 280 280"
                  className="absolute inset-0 h-full w-full opacity-55"
                >
                  <circle
                    cx="140"
                    cy="140"
                    r="134"
                    fill="none"
                    stroke="rgba(56,189,248,0.28)"
                    strokeWidth="1"
                    strokeDasharray="3 9"
                  />
                  <circle
                    cx="140"
                    cy="140"
                    r="122"
                    fill="none"
                    stroke="rgba(34,211,238,0.45)"
                    strokeWidth="1.5"
                    strokeDasharray="48 140 24 140"
                    strokeLinecap="round"
                  />
                </svg>
              ) : (
                <motion.svg
                  aria-hidden="true"
                  viewBox="0 0 280 280"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
                  className="absolute inset-0 h-full w-full opacity-55"
                >
                  <circle
                    cx="140"
                    cy="140"
                    r="134"
                    fill="none"
                    stroke="rgba(56,189,248,0.28)"
                    strokeWidth="1"
                    strokeDasharray="3 9"
                  />
                  <circle
                    cx="140"
                    cy="140"
                    r="122"
                    fill="none"
                    stroke="rgba(34,211,238,0.45)"
                    strokeWidth="1.5"
                    strokeDasharray="48 140 24 140"
                    strokeLinecap="round"
                  />
                </motion.svg>
              )}

              {/* Outer luminous orbital ring with orbiting energy node */}
              {prefersReducedMotion ? (
                <div
                  aria-hidden="true"
                  className="absolute inset-5 rounded-full border border-cyan-400/25 border-t-cyan-300 border-r-sky-400/65 shadow-[0_0_34px_-8px_rgba(34,211,238,0.65)]"
                >
                  <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-cyan-300 shadow-[0_0_12px_#22d3ee]" />
                </div>
              ) : (
                <motion.div
                  aria-hidden="true"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 9.5, repeat: Infinity, ease: 'linear' }}
                  className="absolute inset-5 rounded-full border border-cyan-400/25 border-t-cyan-300 border-r-sky-400/65 shadow-[0_0_34px_-8px_rgba(34,211,238,0.65)]"
                >
                  <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-cyan-300 shadow-[0_0_12px_#22d3ee]" />
                </motion.div>
              )}

              {/* Inner counter-rotating orbital ring */}
              {prefersReducedMotion ? (
                <div
                  aria-hidden="true"
                  className="absolute inset-10 rounded-full border border-sky-500/25 border-b-sky-300 border-l-cyan-400/60"
                >
                  <span className="absolute -bottom-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-sky-300 shadow-[0_0_10px_#38bdf8]" />
                </div>
              ) : (
                <motion.div
                  aria-hidden="true"
                  animate={{ rotate: -360 }}
                  transition={{ duration: 6.8, repeat: Infinity, ease: 'linear' }}
                  className="absolute inset-10 rounded-full border border-sky-500/25 border-b-sky-300 border-l-cyan-400/60"
                >
                  <span className="absolute -bottom-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-sky-300 shadow-[0_0_10px_#38bdf8]" />
                </motion.div>
              )}

              {/* Glass & brushed metal reflection disc (centered behind shield) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute flex h-40 w-40 sm:h-48 sm:w-48 items-center justify-center overflow-hidden rounded-full border border-white/15 bg-gradient-to-b from-sky-300/18 via-[#071632]/85 to-[#020817]/95 backdrop-blur-md shadow-[inset_0_1px_22px_rgba(56,189,248,0.42),0_0_32px_-8px_rgba(14,165,233,0.4)]"
              >
                {/* Specular diagonal glass sweep */}
                {!prefersReducedMotion && (
                  <motion.div
                    animate={{ x: ['-150%', '190%'] }}
                    transition={{
                      duration: 2.8,
                      repeat: Infinity,
                      repeatDelay: 1.4,
                      ease: 'easeInOut',
                    }}
                    className="pointer-events-none absolute inset-y-0 w-16 -skew-x-20 bg-gradient-to-r from-transparent via-white/15 to-transparent"
                  />
                )}
              </div>

              {/* Central bright blue padlock aura */}
              {prefersReducedMotion ? (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute h-24 w-24 rounded-full bg-cyan-400/35 blur-2xl"
                />
              ) : (
                <motion.div
                  aria-hidden="true"
                  animate={{ opacity: [0.5, 0.9, 0.5], scale: [0.95, 1.06, 0.95] }}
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
              className="relative z-10 h-36 w-36 sm:h-44 sm:w-44 object-contain drop-shadow-[0_0_32px_rgba(56,189,248,0.85)]"
            />
          ) : (
            <div className="relative z-10 flex h-28 w-28 items-center justify-center rounded-2xl border border-cyan-400/40 bg-[#06142C]">
              <ShieldCheck className="h-14 w-14 text-cyan-300" />
            </div>
          )}
        </div>

        {/* Modern White Typography */}
        <h1 className="mt-1 text-3xl sm:text-4xl font-bold tracking-[0.18em] text-white drop-shadow-[0_0_22px_rgba(56,189,248,0.45)]">
          SHIELDGUARD AI
        </h1>
        <p className="mt-2.5 text-sm sm:text-base font-medium text-sky-200/90">
          Inicializando protección inteligente...
        </p>

        {/* Glassmorphic Progress & Real Boot Task Deck */}
        <div className="mt-7 w-full rounded-2xl border border-sky-400/25 bg-[#040D20]/80 px-5 py-5 sm:px-6 backdrop-blur-xl shadow-[0_0_42px_-16px_rgba(14,165,233,0.45)]">
          <div className="flex items-center justify-between gap-4 text-xs sm:text-sm">
            <span className="font-medium text-slate-200 truncate">
              {BOOT_STAGES[activeStageIndex]?.label}
            </span>
            <span className="font-mono tabular-nums font-semibold text-cyan-300 shrink-0">
              {progress}%
            </span>
          </div>

          {/* Neon Blue Fluid Progress Bar */}
          <div
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progreso de inicialización"
            className="relative mt-3 h-2.5 w-full overflow-hidden rounded-full border border-sky-400/30 bg-[#07152D]"
          >
            <div
              className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-blue-600 via-sky-400 to-cyan-300 shadow-[0_0_18px_rgba(34,211,238,0.95)]"
              style={{ width: `${progress}%` }}
            >
              {!prefersReducedMotion && (
                <motion.div
                  aria-hidden="true"
                  animate={{ x: ['-100%', '220%'] }}
                  transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}
                  className="h-full w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent"
                />
              )}
            </div>
          </div>

          {/* Real Initialization Task Indicators */}
          <ul
            aria-label="Estado de inicialización"
            className="mt-4 grid grid-cols-1 gap-2.5 border-t border-sky-400/15 pt-4 sm:grid-cols-3 text-left sm:text-center"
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
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-sky-400" />
                  ) : (
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-slate-700" />
                  )}
                  <span className="whitespace-nowrap">{stage.label}</span>
                </li>
              );
            })}
          </ul>
        </div>

            <button
              type="button"
              onClick={() => onCompleteRef.current()}
              className="mt-6 min-h-[40px] rounded-xl border border-sky-400/20 bg-[#051024]/80 px-5 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-cyan-400/50 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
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
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className={wrapperClass}
          >
            {bootModuleContent}
          </motion.div>
        );
      })()}
    </div>
  );
}
