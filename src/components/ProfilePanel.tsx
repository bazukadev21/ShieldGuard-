import { useEffect, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  AlertCircle,
  Award,
  BellRing,
  Check,
  CheckCircle2,
  CloudCog,
  FileDown,
  KeyRound,
  LogOut,
  PencilLine,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type { AuthActionResult } from './AuthRequiredModal';
import {
  AUTH_COMING_SOON_MESSAGE,
  AUTH_COMING_SOON_TITLE,
  getProviderDisplayMeta,
  validateDisplayNameDraft,
  type FirebaseProviderAvailability,
} from '../utils/authValidation';
import {
  fetchUserProfileDocument,
  updateUserProfileDisplayName,
} from '../utils/firebase';

export interface ProfilePanelProps {
  firebaseUser: FirebaseUser | null;
  isAuthenticated: boolean;
  authAvailability?: FirebaseProviderAvailability;
  totalScans: number;
  blockedThreats: number;
  autoShield: boolean;
  onContinueWithMicrosoft: () => Promise<AuthActionResult>;
  onOpenSignIn: () => void;
  onSignOut: () => Promise<void>;
  onProfileUpdated: (newDisplayName: string) => void;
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

const UPCOMING_PROFILE_FEATURES = [
  {
    id: 'cloud-sync',
    title: 'Sincronización en la nube entre dispositivos',
    description:
      'Respalda automáticamente tu lista de confianza e historial entre equipos Windows.',
    Icon: CloudCog,
    accent: 'text-cyan-300',
    glow: 'border-cyan-400/25 bg-cyan-500/10',
  },
  {
    id: 'smart-alerts',
    title: 'Alertas inteligentes por correo y Windows',
    description:
      'Recibe avisos prioritarios cuando ShieldGuard AI detecte intentos críticos de suplantación.',
    Icon: BellRing,
    accent: 'text-violet-300',
    glow: 'border-violet-400/25 bg-violet-500/10',
  },
  {
    id: 'report-vault',
    title: 'Bóveda exportable de reportes',
    description:
      'Genera informes descargables con evidencia de amenazas bloqueadas para auditoría.',
    Icon: FileDown,
    accent: 'text-fuchsia-300',
    glow: 'border-fuchsia-400/25 bg-fuchsia-500/10',
  },
  {
    id: 'defense-badges',
    title: 'Insignias y nivel de ciberdefensa',
    description:
      'Desbloquea rangos y distintivos según tus análisis preventivos y hábitos seguros.',
    Icon: Award,
    accent: 'text-emerald-300',
    glow: 'border-emerald-400/25 bg-emerald-500/10',
  },
] as const;

export function ProfilePanel({
  firebaseUser,
  isAuthenticated,
  authAvailability,
  totalScans,
  blockedThreats,
  autoShield,
  onContinueWithMicrosoft,
  onOpenSignIn,
  onSignOut,
  onProfileUpdated,
}: ProfilePanelProps) {
  const microsoftEnabled = Boolean(authAvailability?.providers.microsoft);
  const isComingSoon = Boolean(authAvailability?.allDisabled ?? true);
  const activeProviderId = isAuthenticated
    ? firebaseUser?.providerData?.[0]?.providerId || 'password'
    : null;
  const providerMeta = getProviderDisplayMeta(activeProviderId);

  const fallbackName =
    firebaseUser?.displayName ||
    firebaseUser?.email?.split('@')[0] ||
    'Defensor Local';

  const [aliasDraft, setAliasDraft] = useState(fallbackName);
  const [savedAlias, setSavedAlias] = useState(fallbackName);
  const [isSavingAlias, setIsSavingAlias] = useState(false);
  const [isConnectingMicrosoft, setIsConnectingMicrosoft] = useState(false);
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<{
    type: 'error' | 'success';
    text: string;
  } | null>(null);

  useEffect(() => {
    setAvatarLoadError(false);
    setStatusFeedback(null);

    if (!firebaseUser || !isAuthenticated) {
      setAliasDraft('Defensor Local');
      setSavedAlias('Defensor Local');
      return;
    }

    const baseName =
      firebaseUser.displayName ||
      firebaseUser.email?.split('@')[0] ||
      'Usuario ShieldGuard';
    setAliasDraft(baseName);
    setSavedAlias(baseName);

    let cancelled = false;
    void fetchUserProfileDocument(firebaseUser)
      .then((docData) => {
        if (cancelled || !docData?.displayName) return;
        setAliasDraft(docData.displayName);
        setSavedAlias(docData.displayName);
      })
      .catch(() => {
        // Fallback smoothly to Auth displayName if Firestore read fails
      });

    return () => {
      cancelled = true;
    };
  }, [firebaseUser, isAuthenticated]);

  const initials = savedAlias
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'SG';

  const handleMicrosoftClick = async () => {
    setStatusFeedback(null);
    setIsConnectingMicrosoft(true);
    try {
      const res = await onContinueWithMicrosoft();
      if (res.ok) {
        setStatusFeedback({
          type: 'success',
          text: 'Sesión iniciada correctamente con tu cuenta Microsoft.',
        });
      } else {
        setStatusFeedback({
          type: 'error',
          text:
            res.message ||
            'No se pudo completar el inicio de sesión con Microsoft.',
        });
      }
    } finally {
      setIsConnectingMicrosoft(false);
    }
  };

  const handleSaveAlias = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusFeedback(null);

    if (!firebaseUser || !isAuthenticated) {
      onOpenSignIn();
      return;
    }

    const check = validateDisplayNameDraft(aliasDraft);
    if (!check.valid) {
      setStatusFeedback({
        type: 'error',
        text: check.error || 'Alias no válido.',
      });
      return;
    }

    setIsSavingAlias(true);
    try {
      const res = await updateUserProfileDisplayName(firebaseUser, check.value);
      if (res.ok && res.displayName) {
        setSavedAlias(res.displayName);
        setAliasDraft(res.displayName);
        onProfileUpdated(res.displayName);
        setStatusFeedback({
          type: 'success',
          text: 'Alias actualizado en tu cuenta ShieldGuard AI.',
        });
      } else {
        setStatusFeedback({
          type: 'error',
          text: res.message || 'No se pudo actualizar tu alias.',
        });
      }
    } catch {
      setStatusFeedback({
        type: 'error',
        text: 'No se pudo guardar el alias en la nube. Intenta de nuevo.',
      });
    } finally {
      setIsSavingAlias(false);
    }
  };

  return (
    <div data-testid="profile-page" className="space-y-6">
      {/* Identity & Active Session Card */}
      <section className="relative overflow-hidden rounded-2xl border border-violet-400/45 bg-gradient-to-br from-[#070614]/92 via-[#0A0820]/88 to-[#0B1126]/92 p-6 sm:p-8 backdrop-blur-xl shadow-[0_0_44px_-14px_rgba(168,85,247,0.55),0_14px_36px_-18px_rgba(34,211,238,0.4)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-cyan-400/75 via-violet-400 to-fuchsia-400/75"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-violet-500/15 blur-3xl"
        />

        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          {/* Avatar + Account Summary */}
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-cyan-400/45 bg-gradient-to-br from-violet-600/35 via-[#0E1633] to-cyan-500/25 text-lg font-bold tracking-wider text-white shadow-[0_0_24px_-6px_rgba(34,211,238,0.7)]">
              {firebaseUser?.photoURL && !avatarLoadError ? (
                <img
                  src={firebaseUser.photoURL}
                  alt={savedAlias}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarLoadError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>{initials}</span>
              )}
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white truncate">
                  {savedAlias}
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-[11px] font-semibold ${
                    isAuthenticated
                      ? providerMeta.isMicrosoft
                        ? 'border-cyan-400/45 bg-cyan-500/15 text-cyan-200'
                        : 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                      : 'border-slate-600/60 bg-slate-800/60 text-slate-300'
                  }`}
                >
                  {providerMeta.isMicrosoft ? (
                    <MicrosoftMark className="h-3 w-3 shrink-0" />
                  ) : isAuthenticated ? (
                    <UserCheck className="h-3 w-3 shrink-0" />
                  ) : (
                    <ShieldCheck className="h-3 w-3 shrink-0 text-slate-400" />
                  )}
                  <span>{providerMeta.shortLabel}</span>
                </span>
              </div>

              <p
                className={`text-xs sm:text-sm text-slate-300 ${
                  isAuthenticated ? 'truncate' : 'leading-relaxed'
                }`}
              >
                {isAuthenticated
                  ? firebaseUser?.email || 'Cuenta vinculada mediante Firebase'
                  : 'Conecta una cuenta Microsoft o Correo para activar las funciones IA.'}
              </p>
              <p className="text-[11px] text-slate-400">
                {providerMeta.label}
              </p>
            </div>
          </div>

          {/* Primary Account Actions */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!isAuthenticated ? (
              <>
                <button
                  type="button"
                  disabled={isConnectingMicrosoft || !microsoftEnabled}
                  onClick={() => void handleMicrosoftClick()}
                  className="inline-flex items-center justify-center gap-2.5 rounded-xl border border-cyan-400/50 bg-gradient-to-r from-[#0C1631] via-[#101C3D] to-[#17123D] px-4 py-2.5 text-xs sm:text-sm font-bold tracking-wide text-white shadow-[0_0_24px_-6px_rgba(34,211,238,0.65)] transition-all hover:border-cyan-300 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
                >
                  <MicrosoftMark className="h-4 w-4 shrink-0" />
                  <span>
                    {isConnectingMicrosoft
                      ? 'Conectando con Microsoft...'
                      : microsoftEnabled
                        ? 'CONTINUAR CON MICROSOFT'
                        : 'MICROSOFT (PRÓXIMAMENTE)'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isConnectingMicrosoft}
                  onClick={onOpenSignIn}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-violet-400/40 bg-[#0D0821]/85 px-4 py-2.5 text-xs sm:text-sm font-semibold text-violet-200 transition-colors hover:border-violet-300 hover:text-white disabled:opacity-60 whitespace-nowrap"
                >
                  <KeyRound className="h-4 w-4 text-violet-300" />
                  <span>{isComingSoon ? 'Estado de acceso' : 'Iniciar sesión con Correo'}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-[#1B0C17]/80 px-4 py-2.5 text-xs sm:text-sm font-semibold text-red-200 transition-colors hover:border-red-400 hover:bg-[#291021] whitespace-nowrap"
              >
                <LogOut className="h-4 w-4" />
                <span>Cerrar sesión</span>
              </button>
            )}
          </div>
        </div>

        {!isAuthenticated && isComingSoon && (
          <div
            role="status"
            className="relative z-10 mt-5 rounded-xl border border-violet-400/40 bg-violet-950/35 px-4 py-3 text-xs leading-relaxed text-slate-200"
          >
            <span className="font-bold text-violet-200">{AUTH_COMING_SOON_TITLE}:</span>{' '}
            {AUTH_COMING_SOON_MESSAGE}
          </div>
        )}

        {statusFeedback && (
          <div
            role={statusFeedback.type === 'error' ? 'alert' : 'status'}
            className={`relative z-10 mt-5 flex items-start gap-2.5 rounded-xl border p-3.5 text-xs leading-relaxed ${
              statusFeedback.type === 'error'
                ? 'border-red-500/45 bg-[#1B0D18]/90 text-red-200'
                : 'border-emerald-500/45 bg-emerald-950/35 text-emerald-200'
            }`}
          >
            {statusFeedback.type === 'error' ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            )}
            <span>{statusFeedback.text}</span>
          </div>
        )}
      </section>

      {/* Functional Row: Editable Alias + Live Protection Stats */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-6 rounded-2xl border border-sky-400/20 bg-[#081124]/80 p-6 backdrop-blur-xl">
          <div className="flex items-center gap-2.5">
            <PencilLine className="h-4 w-4 text-cyan-300" />
            <h3 className="text-base font-bold text-white">
              Personalización de Cuenta
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            {isAuthenticated
              ? 'Tu alias se guarda en Firebase Authentication y en tu perfil de ShieldGuard AI.'
              : 'Inicia sesión con Microsoft o Correo para personalizar y sincronizar tu alias.'}
          </p>

          <form onSubmit={(e) => void handleSaveAlias(e)} className="mt-4 flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              aria-label="Alias de perfil"
              maxLength={120}
              disabled={!isAuthenticated || isSavingAlias}
              value={aliasDraft}
              onChange={(e) => setAliasDraft(e.target.value)}
              placeholder="Tu alias o nombre visible"
              className="flex-1 rounded-xl border border-violet-400/30 bg-[#050310] px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none disabled:opacity-55"
            />
            <button
              type="submit"
              disabled={!isAuthenticated || isSavingAlias}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-[0_0_20px_-6px_rgba(34,211,238,0.65)] transition-all hover:brightness-110 disabled:opacity-50 whitespace-nowrap"
            >
              <Check className="h-4 w-4" />
              <span>{isSavingAlias ? 'Guardando...' : 'Guardar alias'}</span>
            </button>
          </form>
        </section>

        <section className="lg:col-span-6 rounded-2xl border border-sky-400/20 bg-[#081124]/80 p-6 backdrop-blur-xl">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <h3 className="text-base font-bold text-white">
              Resumen de Protección
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Métricas en vivo de tu actividad en este equipo.
          </p>

          <div className="mt-4 grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-sky-400/20 bg-[#050B18]/85 p-3.5">
              <p className="text-[11px] font-medium text-slate-400">
                Pantallas Analizadas
              </p>
              <p className="mt-1 text-xl font-bold text-white">{totalScans}</p>
            </div>
            <div className="rounded-xl border border-sky-400/20 bg-[#050B18]/85 p-3.5">
              <p className="text-[11px] font-medium text-slate-400">
                Amenazas Bloqueadas
              </p>
              <p className="mt-1 text-xl font-bold text-cyan-300">
                {blockedThreats}
              </p>
            </div>
            <div className="rounded-xl border border-sky-400/20 bg-[#050B18]/85 p-3.5">
              <p className="text-[11px] font-medium text-slate-400">
                Escudo Automático
              </p>
              <p
                className={`mt-1 text-base sm:text-lg font-bold ${
                  autoShield ? 'text-emerald-400' : 'text-slate-200'
                }`}
              >
                {autoShield ? 'Activo' : 'Manual'}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Upcoming Profile Capabilities ("Próximamente") */}
      <section className="rounded-2xl border border-violet-400/30 bg-[#070614]/85 p-6 backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-violet-300" />
            <h3 className="text-base font-bold text-white">
              Novedades para Tu Perfil
            </h3>
          </div>
          <span className="text-xs font-semibold text-violet-300">
            Hoja de ruta · Forge Estudio
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {UPCOMING_PROFILE_FEATURES.map(
            ({ id, title, description, Icon, accent, glow }) => (
              <div
                key={id}
                className="flex items-start justify-between gap-3 rounded-xl border border-violet-400/20 bg-[#0B091E]/80 p-4"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${glow}`}
                  >
                    <Icon className={`h-5 w-5 ${accent}`} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-semibold text-white">
                        {title}
                      </h4>
                      <span className="rounded-md border border-violet-400/35 bg-violet-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-violet-200">
                        Próximamente
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">
                      {description}
                    </p>
                  </div>
                </div>
              </div>
            ),
          )}
        </div>
      </section>
    </div>
  );
}
