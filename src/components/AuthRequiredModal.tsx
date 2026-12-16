import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import robotHoloImg from '../assets/images/robot_holo_panel_1797368870294.jpg';
import {
  AUTH_COMING_SOON_MESSAGE,
  AUTH_COMING_SOON_TITLE,
  type FirebaseProviderAvailability,
} from '../utils/authValidation';
import { usePrefersReducedMotion } from '../utils/usePrefersReducedMotion';
import { ShieldBotAvatar } from './ShieldBotAvatar';

export type AuthModalView = 'gate' | 'login' | 'signup' | 'reset';

export interface AuthActionResult {
  ok: boolean;
  requiresEmailVerification?: boolean;
  message?: string;
}

export interface AuthHandlers {
  isConfigured: boolean;
  availability?: FirebaseProviderAvailability;
  userEmail?: string | null;
  emailVerified?: boolean;
  signInWithEmail: (email: string, password: string) => Promise<AuthActionResult>;
  signUpWithEmail: (email: string, password: string) => Promise<AuthActionResult>;
  sendPasswordReset: (email: string) => Promise<AuthActionResult>;
  resendVerificationEmail: () => Promise<AuthActionResult>;
  signInWithMicrosoft: () => Promise<AuthActionResult>;
  signInWithGithub: () => Promise<AuthActionResult>;
}

interface AuthRequiredModalProps {
  open: boolean;
  initialView?: AuthModalView;
  featureLabel?: string;
  auth: AuthHandlers;
  onClose: () => void;
  onAuthSuccess: () => void;
}

function GithubMark({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}

function MicrosoftMark({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 23 23" aria-hidden="true" className={className}>
      <path fill="#f35325" d="M1 1h10v10H1z" />
      <path fill="#81bc06" d="M12 1h10v10H12z" />
      <path fill="#05a6f0" d="M1 12h10v10H1z" />
      <path fill="#ffba08" d="M12 12h10v10H12z" />
    </svg>
  );
}

export function AuthRequiredModal({
  open,
  initialView = 'gate',
  featureLabel,
  auth,
  onClose,
  onAuthSuccess,
}: AuthRequiredModalProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [view, setView] = useState<AuthModalView>(initialView);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [loadingProvider, setLoadingProvider] = useState<
    'email' | 'microsoft' | 'github' | 'verification' | null
  >(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [robotImgError, setRobotImgError] = useState(false);

  const isLoadingRef = useRef(isLoading);
  isLoadingRef.current = isLoading;

  useEffect(() => {
    if (!open) return;
    setView(initialView);
    setErrorMsg(null);
    setInfoMsg(null);
    setNeedsVerification(Boolean(auth.userEmail && !auth.emailVerified));
  }, [open, initialView, auth.userEmail, auth.emailVerified]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoadingRef.current) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const emailProviderAvailable = Boolean(auth.availability?.providers.email);
  const microsoftProviderAvailable = Boolean(auth.availability?.providers.microsoft);
  const githubProviderAvailable = Boolean(auth.availability?.providers.github);
  const isAuthComingSoon =
    !emailProviderAvailable && !microsoftProviderAvailable && !githubProviderAvailable;

  const validateEmailField = (raw: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.trim());

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (!emailProviderAvailable) {
      setInfoMsg(AUTH_COMING_SOON_MESSAGE);
      return;
    }

    const trimmedEmail = email.trim();
    if (!validateEmailField(trimmedEmail)) {
      setErrorMsg('Ingresa un correo electrónico válido.');
      return;
    }

    if (view === 'reset') {
      setIsLoading(true);
      setLoadingProvider('email');
      try {
        const res = await auth.sendPasswordReset(trimmedEmail);
        if (res.ok) {
          setInfoMsg(
            res.message ||
              'Te enviamos un enlace para restablecer tu contraseña. Revisa tu bandeja o spam.',
          );
        } else {
          setErrorMsg(res.message || 'No se pudo enviar el correo de recuperación.');
        }
      } finally {
        setIsLoading(false);
        setLoadingProvider(null);
      }
      return;
    }

    if (password.length < 6) {
      setErrorMsg('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    if (view === 'signup' && password !== confirmPassword) {
      setErrorMsg('Las contraseñas no coinciden.');
      return;
    }

    setIsLoading(true);
    setLoadingProvider('email');
    try {
      const res =
        view === 'signup'
          ? await auth.signUpWithEmail(trimmedEmail, password)
          : await auth.signInWithEmail(trimmedEmail, password);

      if (res.requiresEmailVerification) {
        setNeedsVerification(true);
        setInfoMsg(
          res.message ||
            'Verifica tu correo electrónico usando el enlace enviado antes de continuar.',
        );
        return;
      }

      if (res.ok) {
        onAuthSuccess();
      } else {
        setErrorMsg(res.message || 'No se pudo completar la autenticación.');
      }
    } finally {
      setIsLoading(false);
      setLoadingProvider(null);
    }
  };

  const handleProviderSignIn = async (provider: 'microsoft' | 'github') => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (
      (provider === 'microsoft' && !microsoftProviderAvailable) ||
      (provider === 'github' && !githubProviderAvailable)
    ) {
      setInfoMsg(auth.availability?.reason || AUTH_COMING_SOON_MESSAGE);
      return;
    }
    setIsLoading(true);
    setLoadingProvider(provider);
    try {
      const res =
        provider === 'microsoft'
          ? await auth.signInWithMicrosoft()
          : await auth.signInWithGithub();
      if (res.ok) {
        onAuthSuccess();
      } else {
        setErrorMsg(res.message || 'No se pudo iniciar sesión con el proveedor.');
      }
    } finally {
      setIsLoading(false);
      setLoadingProvider(null);
    }
  };

  const handleResendVerification = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setIsLoading(true);
    setLoadingProvider('verification');
    try {
      const res = await auth.resendVerificationEmail();
      if (res.ok) {
        setInfoMsg(res.message || 'Correo de verificación reenviado.');
      } else {
        setErrorMsg(res.message || 'No se pudo reenviar el correo de verificación.');
      }
    } finally {
      setIsLoading(false);
      setLoadingProvider(null);
    }
  };

  const robotArtwork = !robotImgError ? (
    <div className="relative overflow-hidden rounded-2xl border border-violet-400/35 bg-[#04020E] shadow-[0_0_38px_-10px_rgba(34,211,238,0.55)]">
      <img
        src={robotHoloImg}
        alt="Robot futurista ShieldGuard AI sosteniendo panel holográfico"
        referrerPolicy="no-referrer"
        onError={() => setRobotImgError(true)}
        className="aspect-square w-full object-cover"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060312]/80 via-transparent to-violet-500/10"
      />
    </div>
  ) : (
    <div className="flex aspect-square w-full items-center justify-center rounded-2xl border border-violet-400/35 bg-[#0A0620]">
      <ShieldBotAvatar size="md" />
    </div>
  );

  const modalBody = (
    <>
      {/* Top Luminous Purple & Cyan Hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[2px] bg-gradient-to-r from-cyan-400/70 via-violet-400 to-fuchsia-400/75"
      />

      {/* Close Modal Button */}
      <button
        type="button"
        onClick={onClose}
        disabled={isLoading}
        aria-label="Cerrar ventana"
        className="absolute right-4 top-4 z-30 flex h-8 w-8 items-center justify-center rounded-lg border border-violet-400/25 bg-[#0D0821]/85 text-slate-300 transition-colors hover:border-violet-400/60 hover:text-white disabled:opacity-50"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left Panel: 3D Futuristic ShieldGuard AI Robot + Holographic Interface */}
        <div className="relative flex flex-col items-center justify-center overflow-hidden border-b border-violet-400/25 bg-gradient-to-b from-[#0A051D] via-[#060312] to-[#04020D] p-6 lg:col-span-5 lg:border-b-0 lg:border-r">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(139,92,246,0.28),transparent_65%),radial-gradient(circle_at_60%_70%,rgba(34,211,238,0.18),transparent_60%)]"
          />

          {prefersReducedMotion ? (
            <div className="relative z-10 w-full max-w-[270px]">{robotArtwork}</div>
          ) : (
            <motion.div
              animate={{ y: [0, -6, 0] }}
              transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
              className="relative z-10 w-full max-w-[270px]"
            >
              {robotArtwork}
            </motion.div>
          )}

          {featureLabel && (
            <p className="relative z-10 mt-4 text-center text-xs font-medium text-violet-200/90">
              Función solicitada: <span className="text-cyan-300">{featureLabel}</span>
            </p>
          )}
        </div>

        {/* Right Panel: Gate Prompt OR Real Auth Form */}
        <div className="relative flex flex-col justify-center bg-[#070415]/94 p-6 sm:p-9 lg:col-span-7">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-violet-500/15 blur-3xl"
          />

          <div className="relative z-10">
              {view === 'gate' ? (
                <>
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-cyan-300">
                    <Sparkles className="h-4 w-4 text-violet-400" />
                    <span>Acceso Avanzado · ShieldGuard AI</span>
                  </div>

                  <h2
                    id="auth-modal-title"
                    className="mt-2.5 text-2xl sm:text-3xl font-bold tracking-tight text-white text-balance"
                  >
                    ¡Desbloquea todo el potencial de ShieldGuard AI!
                  </h2>

                  <p className="mt-3 text-sm leading-relaxed text-slate-300">
                    Para utilizar las funciones avanzadas de inteligencia artificial, necesitas iniciar sesión o crear una cuenta gratuita.
                  </p>

                  {isAuthComingSoon && (
                    <div
                      data-testid="auth-coming-soon-banner"
                      role="status"
                      className="mt-4 rounded-xl border border-violet-400/45 bg-gradient-to-r from-violet-950/55 via-[#120A2E]/90 to-[#0B122A]/90 px-4 py-3 text-xs leading-relaxed text-slate-200 shadow-[0_0_24px_-10px_rgba(168,85,247,0.65)]"
                    >
                      <p className="font-bold tracking-wider text-violet-200">
                        {AUTH_COMING_SOON_TITLE}
                      </p>
                      <p className="mt-1 text-slate-300">
                        {AUTH_COMING_SOON_MESSAGE}
                      </p>
                    </div>
                  )}

                  {/* Primary & Secondary Gate Actions */}
                  <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      disabled={!emailProviderAvailable}
                      onClick={() => {
                        setErrorMsg(null);
                        setInfoMsg(null);
                        setView('login');
                      }}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-purple-600 to-cyan-500 px-4 py-3 text-xs sm:text-sm font-bold tracking-wide text-white shadow-[0_0_26px_-4px_rgba(168,85,247,0.8)] transition-all hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
                    >
                      <KeyRound className="h-4 w-4 shrink-0" />
                      <span>INICIAR SESIÓN</span>
                    </button>

                    <button
                      type="button"
                      disabled={!emailProviderAvailable}
                      onClick={() => {
                        setErrorMsg(null);
                        setInfoMsg(null);
                        setView('signup');
                      }}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-400/50 bg-[#0B1229] px-4 py-3 text-xs sm:text-sm font-bold tracking-wide text-slate-100 transition-colors hover:border-cyan-300 hover:bg-[#101C3D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
                    >
                      <UserPlus className="h-4 w-4 shrink-0 text-cyan-300" />
                      <span>CREAR CUENTA GRATIS</span>
                    </button>
                  </div>

                  {/* Direct Providers (Microsoft OAuth + GitHub + Correo) */}
                  <div className="mt-5 border-t border-violet-400/20 pt-4">
                    <p className="text-xs font-medium text-slate-400">
                      Acceso directo con cuenta Microsoft o proveedor seguro:
                    </p>
                    <button
                      type="button"
                      disabled={isLoading || !microsoftProviderAvailable}
                      onClick={() => void handleProviderSignIn('microsoft')}
                      className="mt-2.5 flex w-full items-center justify-center gap-2.5 rounded-xl border border-cyan-400/45 bg-gradient-to-r from-[#0C1631] via-[#101C3D] to-[#131135] px-4 py-3 text-xs sm:text-sm font-bold tracking-wide text-white shadow-[0_0_24px_-8px_rgba(34,211,238,0.55)] transition-all hover:border-cyan-300 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
                    >
                      <MicrosoftMark className="h-4 w-4 shrink-0" />
                      <span>
                        {loadingProvider === 'microsoft'
                          ? 'Conectando con Microsoft...'
                          : microsoftProviderAvailable
                            ? 'CONTINUAR CON MICROSOFT'
                            : 'CONTINUAR CON MICROSOFT (PRÓXIMAMENTE)'}
                      </span>
                    </button>
                    <p className="mt-1.5 text-center text-[11px] text-slate-400">
                      Compatible con Outlook, Hotmail, Live y cuentas escolares o laborales
                    </p>

                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={isLoading || !githubProviderAvailable}
                        onClick={() => void handleProviderSignIn('github')}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-violet-400/25 bg-[#0C091F] px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-400/50 hover:bg-[#130E2F] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
                      >
                        <GithubMark className="h-4 w-4 shrink-0" />
                        <span>
                          {loadingProvider === 'github' ? 'Conectando...' : 'GitHub'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={isLoading || !emailProviderAvailable}
                        onClick={() => {
                          setErrorMsg(null);
                          setInfoMsg(null);
                          setView('login');
                        }}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-violet-400/25 bg-[#0C091F] px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-400/50 hover:bg-[#130E2F] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
                      >
                        <Mail className="h-4 w-4 shrink-0 text-violet-300" />
                        <span>Correo</span>
                      </button>
                    </div>
                  </div>

                  {errorMsg && (
                    <div
                      role="alert"
                      className="mt-4 flex items-start gap-2 rounded-xl border border-red-500/45 bg-[#1B0D18] p-3 text-xs text-red-300"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={onClose}
                    disabled={isLoading}
                    className="mt-4 w-full rounded-xl border border-slate-700/70 bg-transparent px-4 py-2.5 text-xs font-semibold tracking-wide text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
                  >
                    CONTINUAR SIN CUENTA
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setInfoMsg(null);
                      setView('gate');
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-300 hover:text-cyan-300"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Volver</span>
                  </button>

                  <h2
                    id="auth-modal-title"
                    className="mt-2.5 text-xl sm:text-2xl font-bold tracking-tight text-white"
                  >
                    {view === 'signup'
                      ? 'Crear cuenta gratuita'
                      : view === 'reset'
                        ? 'Recuperar contraseña'
                        : 'Iniciar sesión en ShieldGuard AI'}
                  </h2>

                  {isAuthComingSoon && (
                    <div
                      data-testid="auth-coming-soon-banner"
                      role="status"
                      className="mt-3 rounded-xl border border-violet-400/45 bg-gradient-to-r from-violet-950/55 via-[#120A2E]/90 to-[#0B122A]/90 px-4 py-3 text-xs leading-relaxed text-slate-200 shadow-[0_0_24px_-10px_rgba(168,85,247,0.65)]"
                    >
                      <p className="font-bold tracking-wider text-violet-200">
                        {AUTH_COMING_SOON_TITLE}
                      </p>
                      <p className="mt-1 text-slate-300">
                        {AUTH_COMING_SOON_MESSAGE}
                      </p>
                    </div>
                  )}

                  {!isAuthComingSoon && auth.availability?.reason && (
                    <div
                      role="status"
                      className="mt-3 rounded-xl border border-amber-400/40 bg-amber-950/25 px-3.5 py-2.5 text-xs leading-relaxed text-amber-200"
                    >
                      {auth.availability.reason}
                    </div>
                  )}

                  {needsVerification && (
                    <div
                      role="status"
                      className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-400/40 bg-cyan-950/25 px-3.5 py-2.5 text-xs text-cyan-200"
                    >
                      <span>Tu cuenta requiere verificar el correo electrónico.</span>
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={() => void handleResendVerification()}
                        className="font-semibold text-cyan-300 underline hover:text-white"
                      >
                        Reenviar correo
                      </button>
                    </div>
                  )}

                  <form onSubmit={(e) => void handleEmailSubmit(e)} noValidate className="mt-4 space-y-3">
                    <div>
                      <label htmlFor="auth-email" className="block text-xs font-medium text-slate-300">
                        Correo electrónico
                      </label>
                      <div className="relative mt-1">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                          <input
                          id="auth-email"
                          type="email"
                          autoComplete="email"
                          disabled={isLoading || !emailProviderAvailable}
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="tu@correo.com"
                          className="w-full rounded-xl border border-violet-400/30 bg-[#050310] py-2.5 pl-9 pr-3 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                        />
                      </div>
                    </div>

                    {view !== 'reset' && (
                      <div>
                        <label htmlFor="auth-password" className="block text-xs font-medium text-slate-300">
                          Contraseña
                        </label>
                        <div className="relative mt-1">
                          <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                          <input
                            id="auth-password"
                            type="password"
                            autoComplete={view === 'signup' ? 'new-password' : 'current-password'}
                            disabled={isLoading || !emailProviderAvailable}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Mínimo 6 caracteres"
                            className="w-full rounded-xl border border-violet-400/30 bg-[#050310] py-2.5 pl-9 pr-3 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                          />
                        </div>
                      </div>
                    )}

                    {view === 'signup' && (
                      <div>
                        <label htmlFor="auth-confirm" className="block text-xs font-medium text-slate-300">
                          Confirmar contraseña
                        </label>
                        <div className="relative mt-1">
                          <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                          <input
                            id="auth-confirm"
                            type="password"
                            autoComplete="new-password"
                            disabled={isLoading || !emailProviderAvailable}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Repite tu contraseña"
                            className="w-full rounded-xl border border-violet-400/30 bg-[#050310] py-2.5 pl-9 pr-3 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                          />
                        </div>
                      </div>
                    )}

                    {errorMsg && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-xl border border-red-500/45 bg-[#1B0D18] p-3 text-xs text-red-300"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{errorMsg}</span>
                      </div>
                    )}

                    {infoMsg && (
                      <div
                        role="status"
                        className="flex items-start gap-2 rounded-xl border border-emerald-500/45 bg-emerald-950/25 p-3 text-xs text-emerald-300"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{infoMsg}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isLoading || !emailProviderAvailable}
                      className="w-full rounded-xl bg-gradient-to-r from-violet-600 via-purple-600 to-cyan-500 px-4 py-3 text-xs sm:text-sm font-bold text-white shadow-[0_0_24px_-4px_rgba(168,85,247,0.75)] transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {isLoading
                        ? 'Procesando...'
                        : !emailProviderAvailable
                          ? 'PRÓXIMAMENTE'
                          : view === 'signup'
                            ? 'CREAR CUENTA GRATIS'
                            : view === 'reset'
                              ? 'Enviar enlace de recuperación'
                              : 'INICIAR SESIÓN'}
                    </button>
                  </form>

                  {view !== 'reset' && (
                    <div className="mt-4 space-y-2 border-t border-violet-400/15 pt-4">
                      <button
                        type="button"
                        disabled={isLoading || !microsoftProviderAvailable}
                        onClick={() => void handleProviderSignIn('microsoft')}
                        className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-cyan-400/45 bg-gradient-to-r from-[#0C1631] via-[#101C3D] to-[#131135] px-4 py-2.5 text-xs sm:text-sm font-bold tracking-wide text-white transition-all hover:border-cyan-300 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
                      >
                        <MicrosoftMark className="h-4 w-4 shrink-0" />
                        <span>
                          {loadingProvider === 'microsoft'
                            ? 'Conectando con Microsoft...'
                            : microsoftProviderAvailable
                              ? 'CONTINUAR CON MICROSOFT'
                              : 'CONTINUAR CON MICROSOFT (PRÓXIMAMENTE)'}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={isLoading || !githubProviderAvailable}
                        onClick={() => void handleProviderSignIn('github')}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-violet-400/25 bg-[#0C091F] px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-400/50 hover:bg-[#130E2F] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <GithubMark className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {loadingProvider === 'github'
                            ? 'Conectando con GitHub...'
                            : githubProviderAvailable
                              ? 'Continuar con GitHub'
                              : 'GitHub (Próximamente)'}
                        </span>
                      </button>
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    {view === 'login' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setErrorMsg(null);
                            setInfoMsg(null);
                            setView('reset');
                          }}
                          className="text-cyan-300 hover:text-white"
                        >
                          ¿Olvidaste tu contraseña?
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setErrorMsg(null);
                            setInfoMsg(null);
                            setView('signup');
                          }}
                          className="text-violet-300 hover:text-white"
                        >
                          Crear cuenta gratis
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMsg(null);
                          setInfoMsg(null);
                          setView('login');
                        }}
                        className="text-cyan-300 hover:text-white"
                      >
                        Ya tengo cuenta · Iniciar sesión
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={onClose}
                      className="font-semibold text-slate-200 hover:text-white"
                    >
                      CONTINUAR SIN CUENTA
                    </button>
                  </div>
                </>
              )}

              <p className="mt-5 flex items-center gap-2 border-t border-violet-400/15 pt-4 text-[11px] leading-relaxed text-slate-400">
                <ShieldCheck className="h-4 w-4 shrink-0 text-violet-400" />
                <span>
                  Tu seguridad es nuestra prioridad. Tus datos de autenticación se gestionan mediante Firebase.
                </span>
              </p>
          </div>
        </div>
      </div>
    </>
  );

  const modalShellClass =
    'relative w-full max-w-4xl overflow-hidden rounded-2xl border border-violet-400/55 bg-[#060412]/95 text-slate-100 shadow-[0_0_70px_-14px_rgba(168,85,247,0.6),0_28px_72px_-20px_rgba(34,211,238,0.35)]';

  return (
    <div
      data-testid="auth-required-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#020108]/80 p-4 sm:p-6 backdrop-blur-md"
    >
      {prefersReducedMotion ? (
        <div className={modalShellClass}>{modalBody}</div>
      ) : (
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className={modalShellClass}
        >
          {modalBody}
        </motion.div>
      )}
    </div>
  );
}
