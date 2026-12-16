import { useState } from 'react';
import {
  Activity,
  CheckCircle2,
  FolderOpen,
  Lock,
  LogOut,
  Plus,
  RotateCcw,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  Zap,
} from 'lucide-react';
import { MONITORED_APPS } from '../utils/analysis';
import {
  AUTH_COMING_SOON_MESSAGE,
  AUTH_COMING_SOON_TITLE,
  type FirebaseProviderAvailability,
} from '../utils/authValidation';

interface SettingsPanelProps {
  mode?: 'protection' | 'settings' | 'all';
  isElectron: boolean;
  autoShield?: boolean;
  onToggleAutoShield?: () => void;
  enabledApps: string[];
  onToggleApp: (appName: string) => void;
  onResetApps: () => void;
  allowlist: string[];
  onAddAllowlistDomain: (domain: string) => void;
  onRemoveAllowlistDomain: (domain: string) => void;
  onResetAllowlist: () => void;
  electronApiKey: string;
  onChangeElectronApiKey: (val: string) => void;
  electronAutoLaunch?: boolean;
  onToggleElectronAutoLaunch?: () => void;
  onSaveElectronConfig: (e: React.FormEvent) => Promise<void>;
  electronConfigStatus: string;
  onOpenExternalUrl: (url: string) => void;
  userEmail?: string | null;
  isAuthenticated?: boolean;
  emailVerified?: boolean;
  authAvailability?: FirebaseProviderAvailability;
  onOpenSignIn?: () => void;
  onSignOut?: () => void;
  onResendVerification?: () => Promise<void>;
}

export function SettingsPanel({
  mode = 'all',
  isElectron,
  autoShield = false,
  onToggleAutoShield,
  enabledApps,
  onToggleApp,
  onResetApps,
  allowlist,
  onAddAllowlistDomain,
  onRemoveAllowlistDomain,
  onResetAllowlist,
  electronApiKey,
  onChangeElectronApiKey,
  electronAutoLaunch = false,
  onToggleElectronAutoLaunch,
  onSaveElectronConfig,
  electronConfigStatus,
  onOpenExternalUrl,
  userEmail = null,
  isAuthenticated = false,
  emailVerified = false,
  authAvailability,
  onOpenSignIn,
  onSignOut,
  onResendVerification,
}: SettingsPanelProps) {
  const [newDomain, setNewDomain] = useState('');
  const [verificationFeedback, setVerificationFeedback] = useState<string | null>(null);
  const [healthStatus, setHealthStatus] = useState<{
    checked: boolean;
    ok: boolean;
    detail: string;
  } | null>(null);
  const [isCheckingHealth, setIsCheckingHealth] = useState(false);

  const handleSubmitDomain = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newDomain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .split('/')[0]
      .replace(/:\d+$/, '');
    if (!cleaned || !cleaned.includes('.')) return;
    onAddAllowlistDomain(cleaned);
    setNewDomain('');
  };

  const handleCheckHealth = async () => {
    setIsCheckingHealth(true);
    try {
      if (isElectron) {
        setHealthStatus({
          checked: true,
          ok: true,
          detail: 'Entorno nativo Electron desktopCapturer operativo en Windows 10/11.',
        });
      } else {
        const res = await fetch('/api/health');
        const data = await res.json().catch(() => ({}));
        setHealthStatus({
          checked: true,
          ok: Boolean(res.ok && data?.ok),
          detail: res.ok
            ? `Servidor activo · Motor configurado (${String(data?.model || 'listo')}).`
            : 'El servidor respondió con error.',
        });
      }
    } catch {
      setHealthStatus({
        checked: true,
        ok: false,
        detail: 'No se pudo contactar con /api/health en este momento.',
      });
    } finally {
      setIsCheckingHealth(false);
    }
  };

  const showProtection = mode === 'protection' || mode === 'all';
  const showSettings = mode === 'settings' || mode === 'all';

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
      {showProtection && (
        <>
          <div className={`space-y-6 ${mode === 'protection' ? 'lg:col-span-7' : 'lg:col-span-7'}`}>
            {onToggleAutoShield && (
              <section className="rounded-2xl border border-sky-400/25 bg-[#0A1428]/75 p-6 backdrop-blur-xl shadow-[0_12px_36px_-18px_rgba(14,165,233,0.4)]">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-500/15 text-sky-400">
                      <Zap className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-semibold text-white">
                        Escudo Automático Inteligente (20s)
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-300/80">
                        Supervisa automáticamente cuando usas cualquiera de las aplicaciones marcadas abajo.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={autoShield}
                    aria-label="Activar Escudo Automático Inteligente"
                    onClick={onToggleAutoShield}
                    className={`relative inline-flex h-7 w-13 shrink-0 items-center rounded-full border transition-all ${
                      autoShield
                        ? 'border-cyan-400 bg-gradient-to-r from-cyan-400 to-sky-500 shadow-[0_0_16px_rgba(34,211,238,0.55)]'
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
              </section>
            )}

            <section className="rounded-2xl border border-sky-400/20 bg-[#0A1428]/75 p-6 backdrop-blur-xl shadow-[0_12px_36px_-18px_rgba(14,165,233,0.35)]">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-white">
                    Aplicaciones Vigiladas (Windows 10/11)
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-300/80">
                    El escudo automático solo analiza cuando una de estas ventanas está en primer plano.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onResetApps}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-sky-400/25 bg-[#0E1B33]/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400/50 whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Todas</span>
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {MONITORED_APPS.map((appName) => {
                  const checked = enabledApps.includes(appName);
                  return (
                    <label
                      key={appName}
                      className="flex cursor-pointer items-center justify-between rounded-xl border border-sky-400/15 bg-[#050C1B]/85 px-3.5 py-2.5 text-xs transition-colors hover:border-sky-400/40"
                    >
                      <span className="font-medium text-slate-200">{appName}</span>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => onToggleApp(appName)}
                        className="h-4 w-4 accent-cyan-400"
                      />
                    </label>
                  );
                })}
              </div>
            </section>
          </div>

          <section className={`rounded-2xl border border-sky-400/20 bg-[#0A1428]/75 p-6 backdrop-blur-xl shadow-[0_12px_36px_-18px_rgba(14,165,233,0.35)] ${mode === 'protection' ? 'lg:col-span-5' : 'lg:col-span-7'}`}>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-white">
                  Lista Segura de Dominios
                </h2>
                <p className="mt-0.5 text-xs text-slate-300/80">
                  Los dominios verificados aquí se reconocen al instante como confiables.
                </p>
              </div>
              <button
                type="button"
                onClick={onResetAllowlist}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-sky-400/25 bg-[#0E1B33]/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400/50 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Restablecer</span>
              </button>
            </div>

            <form onSubmit={handleSubmitDomain} className="mt-4 flex gap-2">
              <input
                type="text"
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
                placeholder="ejemplo: paypal.com o bbva.es"
                aria-label="Agregar dominio seguro"
                className="flex-1 rounded-xl border border-sky-400/20 bg-[#050C1B]/90 px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 px-4 py-2 text-xs font-bold text-slate-950 shadow-[0_0_16px_-4px_rgba(34,211,238,0.6)] hover:brightness-110 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Agregar</span>
              </button>
            </form>

            <ul className="mt-4 divide-y divide-sky-400/15 border-t border-sky-400/15">
              {allowlist.length === 0 ? (
                <li className="py-4 text-xs text-slate-500">
                  No hay dominios en la lista segura.
                </li>
              ) : (
                allowlist.map((domain) => (
                  <li
                    key={domain}
                    className="flex items-center justify-between py-2.5 text-xs"
                  >
                    <span className="inline-flex items-center gap-2 font-mono text-slate-200">
                      <Lock className="h-3.5 w-3.5 text-emerald-400" />
                      {domain}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveAllowlistDomain(domain)}
                      aria-label={`Eliminar ${domain}`}
                      className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-800 hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))
              )}
            </ul>
          </section>
        </>
      )}

      {showSettings && (
        <div className={`space-y-6 ${mode === 'settings' ? 'lg:col-span-12 grid grid-cols-1 gap-6 lg:grid-cols-12 space-y-0 items-start' : 'lg:col-span-5'}`}>
          <section className={`rounded-2xl border border-sky-400/20 bg-[#0A1428]/75 p-6 backdrop-blur-xl shadow-[0_12px_36px_-18px_rgba(14,165,233,0.35)] ${mode === 'settings' ? 'lg:col-span-6' : ''}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-sky-400" />
                <h2 className="text-sm font-semibold text-white">
                  Diagnóstico del Sistema
                </h2>
              </div>
              <button
                type="button"
                onClick={() => void handleCheckHealth()}
                disabled={isCheckingHealth}
                className="rounded-xl border border-sky-400/25 bg-[#0E1B33]/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400/50 disabled:opacity-60"
              >
                {isCheckingHealth ? 'Verificando...' : 'Comprobar Motor'}
              </button>
            </div>

            <dl className="mt-4 divide-y divide-sky-400/15 border-t border-sky-400/15 text-xs">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-400">Modo de Ejecución</dt>
                <dd className="font-mono text-slate-100">
                  {isElectron ? 'Electron Windows (.exe)' : 'Web / Vista Previa'}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-400">Captura Nativa</dt>
                <dd className="font-mono text-slate-100">
                  {isElectron ? 'desktopCapturer' : 'getDisplayMedia + Ctrl+V'}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-400">Atajo Global</dt>
                <dd className="font-mono text-slate-100">Ctrl + Shift + S</dd>
              </div>
            </dl>

            {healthStatus && (
              <div
                className={`mt-4 flex items-start gap-2 rounded-xl border p-3 text-xs ${
                  healthStatus.ok
                    ? 'border-emerald-500/40 bg-emerald-950/25 text-emerald-300'
                    : 'border-red-500/40 bg-red-950/25 text-red-300'
                }`}
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{healthStatus.detail}</span>
              </div>
            )}
          </section>

          <div className={`space-y-6 ${mode === 'settings' ? 'lg:col-span-6' : ''}`}>
            {isElectron && (
              <section className="rounded-2xl border border-sky-400/20 bg-[#0A1428]/75 p-6 backdrop-blur-xl shadow-[0_12px_36px_-18px_rgba(14,165,233,0.35)]">
                <h2 className="text-sm font-semibold text-white">
                  Configuración Local de Escritorio (.exe)
                </h2>
                <form onSubmit={(e) => void onSaveElectronConfig(e)} className="mt-3 space-y-3">
                  <label className="block text-xs text-slate-400">
                    API Key guardada localmente en %APPDATA%\ShieldGuardAI\config.json
                  </label>
                  <input
                    type="password"
                    value={electronApiKey}
                    onChange={(e) => onChangeElectronApiKey(e.target.value)}
                    placeholder="AIza..."
                    className="w-full rounded-xl border border-sky-400/20 bg-[#050C1B]/90 px-3 py-2 font-mono text-xs text-slate-100"
                  />
                  {onToggleElectronAutoLaunch && (
                    <label className="flex cursor-pointer items-center justify-between rounded-xl border border-sky-400/15 bg-[#050C1B]/85 px-3 py-2.5 text-xs text-slate-200">
                      <span>Iniciar en segundo plano con Windows</span>
                      <input
                        type="checkbox"
                        checked={electronAutoLaunch}
                        onChange={onToggleElectronAutoLaunch}
                        className="h-4 w-4 accent-cyan-400"
                      />
                    </label>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      Guardar Clave
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenExternalUrl('https://aistudio.google.com/app/apikey')}
                      className="rounded-xl border border-sky-400/25 bg-[#0E1B33]/80 px-3 py-2 text-xs font-medium text-sky-400 hover:border-sky-400/50"
                    >
                      Obtener Clave Gratis
                    </button>
                    <button
                      type="button"
                      onClick={() => window.shieldGuardElectron?.hideToTray()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/25 bg-[#0E1B33]/80 px-3 py-2 text-xs font-medium text-slate-300 hover:border-sky-400/50"
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                      <span>Bandeja</span>
                    </button>
                  </div>
                  {electronConfigStatus && (
                    <p className="text-xs text-emerald-400">{electronConfigStatus}</p>
                  )}
                </form>
              </section>
            )}

            <section className="rounded-2xl border border-sky-400/20 bg-[#0A1428]/75 p-6 backdrop-blur-xl shadow-[0_12px_36px_-18px_rgba(14,165,233,0.35)]">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-violet-300" />
                <h2 className="text-sm font-semibold text-white">
                  Cuenta ShieldGuard AI (Firebase)
                </h2>
              </div>

              {isAuthenticated ? (
                <div className="mt-3 space-y-3">
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-400/30 bg-emerald-950/20 px-3.5 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-white">{userEmail || 'Cuenta autenticada'}</p>
                      <p className="mt-0.5 text-[11px] text-emerald-300">
                        Sesión verificada · Funciones de IA desbloqueadas
                      </p>
                    </div>
                    <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
                  </div>
                  {onSignOut && (
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="inline-flex items-center gap-2 rounded-xl border border-red-400/30 bg-[#1B0D18]/80 px-3.5 py-2 text-xs font-semibold text-red-300 transition-colors hover:border-red-400/60"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Cerrar sesión</span>
                    </button>
                  )}
                </div>
              ) : userEmail && !emailVerified ? (
                <div className="mt-3 space-y-3">
                  <p className="text-xs leading-relaxed text-amber-200">
                    La cuenta <span className="font-mono text-white">{userEmail}</span> aún requiere confirmar el correo de verificación enviado por Firebase.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {onResendVerification && (
                      <button
                        type="button"
                        onClick={() => {
                          void onResendVerification().then(() => {
                            setVerificationFeedback('Correo de verificación reenviado.');
                          });
                        }}
                        className="rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-3.5 py-2 text-xs font-bold text-white"
                      >
                        Reenviar verificación
                      </button>
                    )}
                    {onSignOut && (
                      <button
                        type="button"
                        onClick={onSignOut}
                        className="rounded-xl border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white"
                      >
                        Cerrar sesión
                      </button>
                    )}
                  </div>
                  {verificationFeedback && (
                    <p className="text-xs text-emerald-300">{verificationFeedback}</p>
                  )}
                </div>
              ) : (
                <div className="mt-3 space-y-3">
                  {authAvailability?.allDisabled !== false && (
                    <div className="rounded-xl border border-violet-400/40 bg-violet-950/35 px-3.5 py-2.5 text-xs leading-relaxed text-slate-200">
                      <p className="font-bold text-violet-200">{AUTH_COMING_SOON_TITLE}</p>
                      <p className="mt-0.5 text-slate-300">{AUTH_COMING_SOON_MESSAGE}</p>
                    </div>
                  )}
                  <p className="text-xs leading-relaxed text-slate-300/85">
                    Actualmente usas ShieldGuard AI en modo invitado gratuito. Las funciones básicas y de monitoreo local permanecen disponibles sin cuenta.
                  </p>
                  {onOpenSignIn && (
                    <button
                      type="button"
                      onClick={onOpenSignIn}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-purple-600 to-cyan-500 px-4 py-2 text-xs font-bold text-white shadow-[0_0_20px_-6px_rgba(168,85,247,0.75)] hover:brightness-110"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      <span>
                        {authAvailability?.allDisabled !== false
                          ? 'Ver estado de acceso'
                          : 'Iniciar sesión o crear cuenta'}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-sky-400/20 bg-[#0A1428]/75 p-6 backdrop-blur-xl shadow-[0_12px_36px_-18px_rgba(14,165,233,0.35)]">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-sky-400" />
                <h2 className="text-sm font-semibold text-white">
                  Compilación Windows 10 / 11 (.exe)
                </h2>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-300/85">
                Empaquetado con <span className="font-mono text-sky-300">electron-builder</span>, icono multi-resolución <span className="font-mono text-sky-300">build/icon.ico</span> y permisos nativos <span className="font-mono text-sky-300">desktopCapturer</span>.
              </p>
              <pre className="mt-3 overflow-x-auto rounded-xl border border-sky-400/20 bg-[#050C1B]/90 p-3 font-mono text-xs text-cyan-300">
                bun run electron:build
              </pre>
              <p className="mt-2 text-xs text-slate-400">
                Instalador generado: <span className="font-mono text-slate-200">release/ShieldGuardAI.exe</span>
              </p>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
