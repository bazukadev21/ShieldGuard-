import { useState } from 'react';
import {
  Minus,
  ShieldCheck,
  Square,
  User,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import welcomeCityBg from '../assets/images/welcome_cyber_city_1797291696510.jpg';
import { createGuestSession, type GuestSession } from '../utils/analysis';
import { usePrefersReducedMotion } from '../utils/usePrefersReducedMotion';

interface WelcomeScreenProps {
  isElectron: boolean;
  onContinueGuest: (session: GuestSession) => void;
  onOpenSignIn: () => void;
}

export function WelcomeScreen({
  isElectron,
  onContinueGuest,
  onOpenSignIn,
}: WelcomeScreenProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [isEntering, setIsEntering] = useState(false);
  const [isExpandedFrame, setIsExpandedFrame] = useState(false);
  const [windowNotice, setWindowNotice] = useState<string | null>(null);
  const [bgFailed, setBgFailed] = useState(false);

  const handleContinueFree = () => {
    if (isEntering) return;
    setWindowNotice(null);
    setIsEntering(true);
    const session = createGuestSession();

    const delay = prefersReducedMotion ? 160 : 760;
    window.setTimeout(() => {
      onContinueGuest(session);
    }, delay);
  };

  const handleMinimize = () => {
    if (isElectron && window.shieldGuardElectron?.minimizeWindow) {
      window.shieldGuardElectron.minimizeWindow();
      return;
    }
    setWindowNotice(
      'En la app de Windows (.exe) este botón minimiza la ventana a la barra de tareas.',
    );
  };

  const handleMaximize = () => {
    if (isElectron && window.shieldGuardElectron?.toggleMaximizeWindow) {
      window.shieldGuardElectron.toggleMaximizeWindow();
      return;
    }
    setIsExpandedFrame((prev) => !prev);
  };

  const handleClose = () => {
    if (isElectron && window.shieldGuardElectron) {
      window.shieldGuardElectron.hideToTray();
      return;
    }
    handleContinueFree();
  };

  return (
    <div
      data-testid="welcome-screen"
      className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[#020817] p-4 sm:p-8 text-white"
    >
      {/* Atmospheric #020817 Electric Blue Illumination */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_25%_30%,rgba(14,165,233,0.22),transparent_55%),radial-gradient(ellipse_at_80%_75%,rgba(37,99,235,0.2),transparent_55%)]"
      />

      {/* Elegant Windows-Styled Split Container */}
      {(() => {
        const windowShellClass = `relative z-10 w-full overflow-hidden rounded-2xl border border-sky-400/45 bg-[#040B1B]/95 backdrop-blur-2xl shadow-[0_0_64px_-14px_rgba(34,211,238,0.45),0_28px_70px_-22px_rgba(2,8,23,0.95)] transition-all duration-200 ${
          isExpandedFrame ? 'max-w-6xl' : 'max-w-5xl'
        }`;
        const windowContent = (
          <>
        {/* Top Luminous Cyan Hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[1.5px] bg-gradient-to-r from-sky-500/40 via-cyan-300 to-blue-500/50"
        />

        {/* Elegant Windows Title Bar */}
        <div className="relative z-20 flex items-center justify-between border-b border-sky-400/20 bg-[#030917]/90 px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <img
              src="./icon.png"
              alt="ShieldGuard AI"
              className="h-5 w-5 object-contain"
            />
            <span className="text-xs font-semibold tracking-wide text-slate-200">
              ShieldGuard AI · Forge Estudio
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleMinimize}
              aria-label="Minimizar ventana"
              className="flex h-7 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-sky-500/15 hover:text-white"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleMaximize}
              aria-label="Maximizar o restaurar ventana"
              className="flex h-7 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-sky-500/15 hover:text-white"
            >
              <Square className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Cerrar bienvenida y continuar"
              className="flex h-7 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-red-500/25 hover:text-red-300"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* 2-Column Split Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left Panel: Futuristic Blue City + Large Metallic Shield */}
          <div className="relative min-h-[280px] lg:min-h-[520px] overflow-hidden bg-[#020A1E] lg:col-span-6 flex items-center justify-center p-8">
            {!bgFailed && (
              <img
                src={welcomeCityBg}
                alt="Ciudad tecnológica iluminada en azul"
                referrerPolicy="no-referrer"
                onError={() => setBgFailed(true)}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-75"
              />
            )}

            {/* Deep navy gradient & luminous tech grid overlay */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#020817]/95 via-[#031029]/45 to-[#020817]/75"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_48%,rgba(56,189,248,0.28),transparent_60%)]"
            />

            {/* Tech circuit lines overlay */}
            <svg
              aria-hidden="true"
              viewBox="0 0 600 520"
              className="pointer-events-none absolute inset-0 h-full w-full opacity-45"
            >
              <path
                d="M 24 85 L 145 85 L 185 125 L 260 125 M 576 110 L 455 110 L 415 150 L 340 150 M 30 440 L 175 440 L 210 405"
                fill="none"
                stroke="#38BDF8"
                strokeWidth="1.2"
                strokeOpacity="0.55"
              />
              <circle cx="260" cy="125" r="3" fill="#22D3EE" />
              <circle cx="340" cy="150" r="3" fill="#22D3EE" />
              <circle cx="210" cy="405" r="3" fill="#38BDF8" />
            </svg>

            {/* Centered Large Metallic ShieldGuard AI Emblem */}
            <div className="relative z-10 flex flex-col items-center">
              <div className="relative flex h-56 w-56 sm:h-64 sm:w-64 items-center justify-center">
                <div className="absolute inset-4 rounded-full bg-cyan-400/25 blur-3xl" />
                {prefersReducedMotion ? (
                  <div
                    aria-hidden="true"
                    className="absolute inset-2 rounded-full border border-cyan-400/30 border-t-cyan-300/90"
                  />
                ) : (
                  <motion.div
                    aria-hidden="true"
                    animate={{ rotate: 360 }}
                    transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
                    className="absolute inset-2 rounded-full border border-cyan-400/30 border-t-cyan-300/90"
                  />
                )}
                <div className="absolute inset-8 rounded-full border border-sky-400/25" />
                <img
                  src="./icon.png"
                  alt="Escudo oficial ShieldGuard AI"
                  className="relative h-48 w-48 sm:h-56 sm:w-56 object-contain drop-shadow-[0_0_40px_rgba(56,189,248,0.8)]"
                />
              </div>
              <p className="mt-2 text-xs font-medium tracking-widest text-cyan-300/90">
                WINDOWS 10 · WINDOWS 11
              </p>
            </div>
          </div>

          {/* Right Panel: Dark Bluish-Black Glass Card + Welcome Actions */}
          <div className="relative flex flex-col justify-center bg-[#040B1A]/94 p-8 sm:p-11 lg:col-span-6 border-t lg:border-t-0 lg:border-l border-cyan-400/25">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-sky-500/15 blur-3xl"
            />

            <div className="relative z-10">
              <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-white text-balance">
                Bienvenido a ShieldGuard AI
              </h1>
              <p className="mt-3 text-sm sm:text-base text-slate-300">
                Tu seguridad, nuestra prioridad.
              </p>

              <div className="mt-8 space-y-3">
                {/* Primary CTA: Continue Free Without Account */}
                <div>
                  <button
                    type="button"
                    onClick={handleContinueFree}
                    disabled={isEntering}
                    className={`group relative flex w-full items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-400 px-6 py-3.5 text-sm sm:text-base font-bold text-white transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                      isEntering
                        ? 'brightness-125 shadow-[0_0_40px_rgba(34,211,238,0.95)] scale-[0.99]'
                        : 'shadow-[0_0_26px_-4px_rgba(56,189,248,0.75)] hover:brightness-110 hover:shadow-[0_0_36px_rgba(34,211,238,0.95)]'
                    }`}
                  >
                    <ShieldCheck className="h-5 w-5 shrink-0" />
                    <span>Continuar gratis sin cuenta</span>
                  </button>

                  <p className="mt-2 px-1 text-center text-xs leading-relaxed text-slate-300/85">
                    Comienza gratis al instante con la IA y todas las herramientas de protección activas.
                  </p>
                </div>

                {/* Secondary CTA: Sign In */}
                <button
                  type="button"
                  onClick={() => {
                    setWindowNotice(null);
                    onOpenSignIn();
                  }}
                  disabled={isEntering}
                  className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-cyan-400/45 bg-[#061124] px-6 py-3.5 text-sm sm:text-base font-semibold text-slate-100 transition-colors hover:border-cyan-300 hover:bg-[#0A1A36] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 disabled:opacity-60"
                >
                  <User className="h-5 w-5 shrink-0 text-cyan-300" />
                  <span>Iniciar sesión</span>
                </button>
              </div>

              <p className="mt-4 text-center text-xs text-slate-400">
                No necesitas una cuenta Microsoft para comenzar.
              </p>

              {windowNotice && (
                <p className="mt-4 text-center text-xs text-sky-300/90">
                  {windowNotice}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Transition Overlay when entering Dashboard ("Preparando ShieldGuard AI...") */}
        {isEntering &&
          (prefersReducedMotion ? (
            <div
              data-testid="welcome-transition-overlay"
              className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#020817]/95 backdrop-blur-xl"
            >
              <div className="relative flex h-36 w-36 items-center justify-center">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full border-2 border-cyan-400/20 border-t-cyan-300 shadow-[0_0_28px_rgba(34,211,238,0.65)]"
                />
                <img
                  src="./icon.png"
                  alt="ShieldGuard AI"
                  className="h-24 w-24 object-contain drop-shadow-[0_0_28px_rgba(56,189,248,0.85)]"
                />
              </div>
              <p className="mt-4 text-base font-semibold tracking-wide text-white">
                Preparando ShieldGuard AI...
              </p>
              <p className="mt-1 text-xs text-cyan-300/90">
                Iniciando sesión local de invitado
              </p>
            </div>
          ) : (
            <motion.div
              data-testid="welcome-transition-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.22 }}
              className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#020817]/95 backdrop-blur-xl"
            >
              <div className="relative flex h-36 w-36 items-center justify-center">
                <motion.div
                  aria-hidden="true"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1.4, repeat: Infinity, ease: 'linear' }}
                  className="absolute inset-0 rounded-full border-2 border-cyan-400/20 border-t-cyan-300 shadow-[0_0_28px_rgba(34,211,238,0.65)]"
                />
                <motion.img
                  src="./icon.png"
                  alt="ShieldGuard AI"
                  initial={{ scale: 0.88 }}
                  animate={{ scale: 1.05 }}
                  transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                  className="h-24 w-24 object-contain drop-shadow-[0_0_28px_rgba(56,189,248,0.85)]"
                />
              </div>
              <p className="mt-4 text-base font-semibold tracking-wide text-white">
                Preparando ShieldGuard AI...
              </p>
              <p className="mt-1 text-xs text-cyan-300/90">
                Iniciando sesión local de invitado
              </p>
            </motion.div>
          ))}
          </>
        );

        return prefersReducedMotion ? (
          <div className={windowShellClass}>{windowContent}</div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className={windowShellClass}
          >
            {windowContent}
          </motion.div>
        );
      })()}
    </div>
  );
}
