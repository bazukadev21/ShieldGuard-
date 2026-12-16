import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  Bot,
  BrainCircuit,
  ClipboardPaste,
  EyeOff,
  History,
  Home,
  Lightbulb,
  LogIn,
  Monitor,
  ScanSearch,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
  UserCircle2,
} from 'lucide-react';
import { MotionConfig } from 'motion/react';
import type { User as FirebaseUser } from 'firebase/auth';
import { AiAssistantPanel } from './components/AiAssistantPanel';
import { AlertCenterPanel } from './components/AlertCenterPanel';
import {
  AuthRequiredModal,
  type AuthHandlers,
  type AuthModalView,
} from './components/AuthRequiredModal';
import { CyberBackdrop } from './components/CyberBackdrop';
import { FeedbackPanel } from './components/FeedbackPanel';
import { ForgeStudioPanel } from './components/ForgeStudioPanel';
import { GhostModePanel } from './components/GhostModePanel';
import { HistoryPanel } from './components/HistoryPanel';
import { HomeDashboard } from './components/HomeDashboard';
import { ProfilePanel } from './components/ProfilePanel';
import { RiskAlertModal } from './components/RiskAlertModal';
import { SettingsPanel } from './components/SettingsPanel';
import { SplashScreen } from './components/SplashScreen';
import { UrlAnalyzerPanel } from './components/UrlAnalyzerPanel';
import { WelcomeScreen } from './components/WelcomeScreen';
import {
  DEFAULT_ALLOWLIST,
  DEFAULT_SEED_FEEDBACK,
  formatSystemContextSummary,
  isMonitoredWindowTitle,
  MONITORED_APPS,
  normalizeSecurityAnalysis,
  summarizeRiskCounts,
  toggleFeedbackVote,
  type ChatMessage,
  type FeedbackItem,
  type GuestSession,
  type ScanHistoryItem,
  type SecurityAnalysis,
} from './utils/analysis';
import {
  DEFAULT_AUTH_AVAILABILITY_PENDING,
  type FirebaseProviderAvailability,
} from './utils/authValidation';
import {
  captureScreenFrame,
  generatePhishingSampleFrame,
  readImageFileAsFrame,
  type CapturedFrame,
} from './utils/capture';
import {
  checkFirebaseAuthAvailability,
  completeFirebaseRedirectIfPresent,
  isFirebaseUserVerifiedForAccess,
  resendFirebaseVerificationEmail,
  sendFirebasePasswordReset,
  signInWithFirebaseEmail,
  signInWithFirebaseGithub,
  signInWithFirebaseMicrosoft,
  signOutFromFirebase,
  signUpWithFirebaseEmail,
  subscribeToFirebaseAuth,
} from './utils/firebase';
import {
  computeMuteUntilIso,
  countPendingAlarms,
  DEFAULT_SMART_ALARM_SETTINGS,
  isAlarmMuted,
  mergeOrDeduplicateAlarms,
  playSmartAlarmChime,
  type GhostModeReport,
  type SmartAlarmAlert,
  type SmartAlarmCheckOutcome,
  type SmartAlarmSettings,
} from './utils/ghostAndAlarm';
import { usePrefersReducedMotion } from './utils/usePrefersReducedMotion';
import {
  executeGhostModeAudit,
  executeSmartAlarmSweep,
} from './utils/windowsMonitorClient';

type ActiveTab =
  | 'home'
  | 'analysis'
  | 'assistant'
  | 'ghost'
  | 'alerts'
  | 'protection'
  | 'history'
  | 'feedback'
  | 'profile'
  | 'settings'
  | 'forgestudio';

const HISTORY_STORAGE_KEY = 'shieldguard_scan_history_v1';
const ALLOWLIST_STORAGE_KEY = 'shieldguard_allowlist_v1';
const ENABLED_APPS_STORAGE_KEY = 'shieldguard_enabled_apps_v1';
const CHAT_STORAGE_KEY = 'shieldguard_chat_history_v1';
const FEEDBACK_STORAGE_KEY = 'shieldguard_feedback_items_v1';
const GUEST_SESSION_STORAGE_KEY = 'shieldguard_guest_session_v1';
const SMART_ALERTS_STORAGE_KEY = 'shieldguard_smart_alarms_v1';
const SMART_ALARM_SETTINGS_STORAGE_KEY = 'shieldguard_smart_alarm_settings_v1';
const AUTO_SHIELD_INTERVAL_SEC = 20;

type ScreenPhase = 'splash' | 'welcome' | 'dashboard';

const NAV_ITEMS: {
  id: ActiveTab;
  label: string;
  Icon: typeof Home;
}[] = [
  { id: 'home', label: 'Inicio', Icon: Home },
  { id: 'analysis', label: 'Análisis', Icon: ScanSearch },
  { id: 'assistant', label: 'Asistente IA', Icon: Bot },
  { id: 'ghost', label: 'Ghost Mode', Icon: EyeOff },
  { id: 'alerts', label: 'Centro de Alertas', Icon: BellRing },
  { id: 'protection', label: 'Protección', Icon: Shield },
  { id: 'history', label: 'Historial', Icon: History },
  { id: 'feedback', label: 'Sugerencias', Icon: Lightbulb },
  { id: 'profile', label: 'Tu Perfil', Icon: UserCircle2 },
  { id: 'settings', label: 'Ajustes', Icon: Settings },
  { id: 'forgestudio', label: 'Forge Estudio', Icon: Sparkles },
];

export default function App() {
  const prefersReducedMotion = usePrefersReducedMotion();
  const isElectron = Boolean(window.shieldGuardElectron?.isElectron);

  const [screenPhase, setScreenPhase] = useState<ScreenPhase>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('autostart') === '1' ? 'dashboard' : 'splash';
    } catch {
      return 'splash';
    }
  });

  const [_guestSession, setGuestSession] = useState<GuestSession | null>(() => {
    try {
      const saved = localStorage.getItem(GUEST_SESSION_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as GuestSession) : null;
    } catch {
      return null;
    }
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('home');

  const [history, setHistory] = useState<ScanHistoryItem[]>(() => {
    try {
      const saved = localStorage.getItem(HISTORY_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as ScanHistoryItem[]) : [];
    } catch {
      return [];
    }
  });

  const [allowlist, setAllowlist] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(ALLOWLIST_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : DEFAULT_ALLOWLIST;
    } catch {
      return DEFAULT_ALLOWLIST;
    }
  });

  const [enabledApps, setEnabledApps] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(ENABLED_APPS_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [...MONITORED_APPS];
    } catch {
      return [...MONITORED_APPS];
    }
  });

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = localStorage.getItem(CHAT_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as ChatMessage[]) : [];
    } catch {
      return [];
    }
  });

  const [feedbackItems, setFeedbackItems] = useState<FeedbackItem[]>(() => {
    try {
      const saved = localStorage.getItem(FEEDBACK_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as FeedbackItem[]) : DEFAULT_SEED_FEEDBACK;
    } catch {
      return DEFAULT_SEED_FEEDBACK;
    }
  });

  const [autoShield, setAutoShield] = useState<boolean>(false);
  const [countdownSec, setCountdownSec] = useState<number>(AUTO_SHIELD_INTERVAL_SEC);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [activeAlert, setActiveAlert] = useState<ScanHistoryItem | null>(null);
  const [errorBanner, setErrorBanner] = useState<{ titulo: string; detalles: string[] } | null>(
    null,
  );

  // Electron-only local configuration (used only inside desktop .exe when no server env key exists)
  const [electronApiKey, setElectronApiKey] = useState<string>('');
  const [electronAutoLaunch, setElectronAutoLaunch] = useState<boolean>(false);
  const [electronConfigStatus, setElectronConfigStatus] = useState<string>('');

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authAvailability, setAuthAvailability] = useState<FirebaseProviderAvailability>(
    DEFAULT_AUTH_AVAILABILITY_PENDING,
  );
  const [profileDisplayNameOverride, setProfileDisplayNameOverride] = useState<string | null>(
    null,
  );
  const [authModal, setAuthModal] = useState<{
    open: boolean;
    initialView: AuthModalView;
    featureLabel?: string;
  }>({ open: false, initialView: 'gate' });

  // Ghost Mode + Smart Alarm state
  const [ghostReport, setGhostReport] = useState<GhostModeReport | null>(null);
  const [isAuditingGhost, setIsAuditingGhost] = useState(false);

  const [smartAlarmSettings, setSmartAlarmSettings] = useState<SmartAlarmSettings>(() => {
    try {
      const saved = localStorage.getItem(SMART_ALARM_SETTINGS_STORAGE_KEY);
      if (!saved) return DEFAULT_SMART_ALARM_SETTINGS;
      const parsed = JSON.parse(saved) as Partial<SmartAlarmSettings>;
      return {
        ...DEFAULT_SMART_ALARM_SETTINGS,
        ...parsed,
        enabledSources: {
          ...DEFAULT_SMART_ALARM_SETTINGS.enabledSources,
          ...(parsed.enabledSources || {}),
        },
        watchedFolders: Array.isArray(parsed.watchedFolders) ? parsed.watchedFolders : [],
      };
    } catch {
      return DEFAULT_SMART_ALARM_SETTINGS;
    }
  });

  const [smartAlerts, setSmartAlerts] = useState<SmartAlarmAlert[]>(() => {
    try {
      const saved = localStorage.getItem(SMART_ALERTS_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as SmartAlarmAlert[]) : [];
    } catch {
      return [];
    }
  });
  const [smartAlarmLastCheckedAt, setSmartAlarmLastCheckedAt] = useState<string | null>(null);
  const [smartAlarmModeLabel, setSmartAlarmModeLabel] = useState<string>(
    isElectron
      ? 'Comprobación periódica en Windows 10/11'
      : 'Comprobación periódica web (sensores Windows requieren .exe)',
  );
  const [smartAlarmOutcomes, setSmartAlarmOutcomes] = useState<SmartAlarmCheckOutcome[]>([]);
  const [isSweepingAlarms, setIsSweepingAlarms] = useState(false);
  const [alarmToastBanner, setAlarmToastBanner] = useState<SmartAlarmAlert | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isScanningRef = useRef<boolean>(false);
  isScanningRef.current = isScanning;
  const isSweepingAlarmsRef = useRef<boolean>(false);
  isSweepingAlarmsRef.current = isSweepingAlarms;
  const smartAlarmSnapshotRef = useRef<Record<string, unknown>>({});
  const smartAlarmSettingsRef = useRef<SmartAlarmSettings>(smartAlarmSettings);
  smartAlarmSettingsRef.current = smartAlarmSettings;

  const isAuthenticated = isFirebaseUserVerifiedForAccess(firebaseUser);

  useEffect(() => {
    void completeFirebaseRedirectIfPresent();
    void checkFirebaseAuthAvailability().then(setAuthAvailability);
    const unsubscribe = subscribeToFirebaseAuth((user) => {
      setFirebaseUser(user);
      setProfileDisplayNameOverride(null);
    });
    return unsubscribe;
  }, []);

  const authHandlers: AuthHandlers = useMemo(
    () => ({
      isConfigured: !authAvailability.allDisabled,
      availability: authAvailability,
      userEmail: firebaseUser?.email ?? null,
      emailVerified: Boolean(firebaseUser?.emailVerified),
      signInWithEmail: signInWithFirebaseEmail,
      signUpWithEmail: signUpWithFirebaseEmail,
      sendPasswordReset: sendFirebasePasswordReset,
      resendVerificationEmail: resendFirebaseVerificationEmail,
      signInWithMicrosoft: signInWithFirebaseMicrosoft,
      signInWithGithub: signInWithFirebaseGithub,
    }),
    [firebaseUser, authAvailability],
  );

  const handleCloseAuthModal = useCallback(() => {
    setAuthModal((prev) => ({ ...prev, open: false }));
  }, []);

  const handleAuthSuccess = useCallback(() => {
    setAuthModal((prev) => ({ ...prev, open: false }));
    setScreenPhase('dashboard');
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOutFromFirebase().catch(() => {});
    setAutoShield(false);
  }, []);

  const navigateToTab = useCallback((tab: ActiveTab) => {
    setActiveTab(tab);
  }, []);

  const handleSplashComplete = useCallback(() => {
    setScreenPhase('welcome');
  }, []);

  const handleContinueGuest = useCallback((session: GuestSession) => {
    setGuestSession(session);
    try {
      localStorage.setItem(GUEST_SESSION_STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage quota issues
    }
    setScreenPhase('dashboard');
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 40)));
    } catch {
      // Ignore storage quota issues
    }
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem(ALLOWLIST_STORAGE_KEY, JSON.stringify(allowlist));
    } catch {
      // Ignore storage quota issues
    }
  }, [allowlist]);

  useEffect(() => {
    try {
      localStorage.setItem(ENABLED_APPS_STORAGE_KEY, JSON.stringify(enabledApps));
    } catch {
      // Ignore storage quota issues
    }
  }, [enabledApps]);

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(chatMessages.slice(-30)));
    } catch {
      // Ignore storage quota issues
    }
  }, [chatMessages]);

  useEffect(() => {
    try {
      localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(feedbackItems.slice(0, 50)));
    } catch {
      // Ignore storage quota issues
    }
  }, [feedbackItems]);

  useEffect(() => {
    try {
      localStorage.setItem(SMART_ALERTS_STORAGE_KEY, JSON.stringify(smartAlerts.slice(0, 80)));
    } catch {
      // Ignore storage quota issues
    }
  }, [smartAlerts]);

  useEffect(() => {
    try {
      localStorage.setItem(
        SMART_ALARM_SETTINGS_STORAGE_KEY,
        JSON.stringify(smartAlarmSettings),
      );
    } catch {
      // Ignore storage quota issues
    }
  }, [smartAlarmSettings]);

  const handleActivateGhostMode = useCallback(async () => {
    if (isAuditingGhost) return;
    setIsAuditingGhost(true);
    try {
      const report = await executeGhostModeAudit(authAvailability);
      setGhostReport(report);
    } finally {
      setIsAuditingGhost(false);
    }
  }, [isAuditingGhost, authAvailability]);

  const runSmartAlarmCheck = useCallback(async () => {
    if (isSweepingAlarmsRef.current) return;
    isSweepingAlarmsRef.current = true;
    setIsSweepingAlarms(true);
    try {
      const currentSettings = smartAlarmSettingsRef.current;
      const result = await executeSmartAlarmSweep(
        smartAlarmSnapshotRef.current,
        currentSettings,
      );
      smartAlarmSnapshotRef.current = result.nextStateSnapshot;
      setSmartAlarmLastCheckedAt(result.checkedAt);
      setSmartAlarmModeLabel(result.monitoringModeLabel);
      setSmartAlarmOutcomes(result.outcomes);

      if (result.candidates.length > 0) {
        let freshlyTriggered: SmartAlarmAlert[] = [];
        setSmartAlerts((prev) => {
          const merged = mergeOrDeduplicateAlarms(prev, result.candidates);
          freshlyTriggered = merged.newlyTriggered;
          return merged.alerts;
        });

        // Wait microtask so state updater runs before inspecting freshlyTriggered
        await Promise.resolve();
        if (
          freshlyTriggered.length > 0 &&
          !isAlarmMuted(currentSettings.mutedUntil)
        ) {
          const topAlert = freshlyTriggered[0];
          setAlarmToastBanner(topAlert);
          if (currentSettings.soundEnabled) {
            playSmartAlarmChime(topAlert.priority);
          }
          if (currentSettings.nativeNotifications) {
            if (isElectron && window.shieldGuardElectron?.notifySmartAlarm) {
              void window.shieldGuardElectron.notifySmartAlarm({
                title: `[${topAlert.priority}] ${topAlert.eventName}`,
                body: topAlert.recommendation,
                priority: topAlert.priority,
              });
            } else if (
              typeof Notification !== 'undefined' &&
              Notification.permission === 'granted'
            ) {
              try {
                new Notification(`[${topAlert.priority}] ${topAlert.eventName}`, {
                  body: topAlert.recommendation,
                });
              } catch {
                // Ignore browser notification restrictions
              }
            }
          }
        }
      }
    } finally {
      isSweepingAlarmsRef.current = false;
      setIsSweepingAlarms(false);
    }
  }, [isElectron]);

  useEffect(() => {
    if (screenPhase !== 'dashboard' || !smartAlarmSettings.enabled) return;
    const initialTid = window.setTimeout(() => {
      void runSmartAlarmCheck();
    }, 1200);
    const intervalMs = Math.max(15, smartAlarmSettings.intervalSec) * 1000;
    const timer = window.setInterval(() => {
      void runSmartAlarmCheck();
    }, intervalMs);

    return () => {
      window.clearTimeout(initialTid);
      window.clearInterval(timer);
    };
  }, [
    screenPhase,
    smartAlarmSettings.enabled,
    smartAlarmSettings.intervalSec,
    runSmartAlarmCheck,
  ]);

  useEffect(() => {
    if (!isElectron || !window.shieldGuardElectron) return;
    window.shieldGuardElectron
      .getDesktopConfig()
      .then((cfg) => {
        setElectronApiKey(cfg.apiKey || '');
        setAutoShield(Boolean(cfg.autoShield));
        setElectronAutoLaunch(Boolean(cfg.autoLaunch));
      })
      .catch(() => {});
  }, [isElectron]);

  const recordAnalysisEntry = useCallback(
    (
      normalized: SecurityAnalysis,
      sourceLabel: string,
      previewThumb?: string,
      openModal = true,
      suppressModal = false,
    ) => {
      const entry: ScanHistoryItem = {
        ...normalized,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toLocaleTimeString('es-ES', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        sourceLabel,
        previewThumb,
      };

      setHistory((prev) => [entry, ...prev].slice(0, 40));

      if (!suppressModal && (openModal || entry.nivel_riesgo !== 'SEGURO')) {
        setActiveAlert(entry);
        if (isElectron && entry.nivel_riesgo !== 'SEGURO') {
          window.shieldGuardElectron?.showAlertWindowFocus();
        }
      }
    },
    [isElectron],
  );

  const analyzeCapturedFrame = useCallback(
    async (frame: CapturedFrame, manualTrigger: boolean) => {
      if (isScanningRef.current) return;
      setIsScanning(true);
      setErrorBanner(null);

      try {
        let rawResult: unknown;

        if (isElectron && window.shieldGuardElectron) {
          rawResult = await window.shieldGuardElectron.analyzeDesktopImage({
            imageBase64: frame.imageBase64,
            mimeType: frame.mimeType,
            contextNote: frame.sourceLabel,
          });
        } else {
          const response = await fetch('/api/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              imageBase64: frame.imageBase64,
              mimeType: frame.mimeType,
              contextNote: frame.sourceLabel,
            }),
          });
          const payload = await response.json().catch(() => ({}));
          if (!response.ok) {
            setErrorBanner({
              titulo: payload.titulo || 'No se pudo completar el análisis',
              detalles: Array.isArray(payload.detalles)
                ? payload.detalles
                : ['Intenta nuevamente en unos segundos.'],
            });
            return;
          }
          rawResult = payload;
        }

        const normalized = normalizeSecurityAnalysis(rawResult);
        recordAnalysisEntry(normalized, frame.sourceLabel, frame.previewUrl, manualTrigger);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (message.includes('API_KEY_MISSING') || message.includes('API_KEY_INVALID')) {
          setActiveTab('settings');
          setErrorBanner({
            titulo: message.includes('API_KEY_INVALID')
              ? 'API Key de Escritorio inválida'
              : 'Falta tu API Key de Escritorio',
            detalles: [
              'Abre la pestaña Ajustes e ingresa tu clave gratuita de Google AI Studio.',
              'La clave se guarda localmente en %APPDATA%\\ShieldGuardAI\\config.json.',
              'Luego presiona Guardar Clave y vuelve a escanear.',
            ],
          });
        } else if (message.includes('QUOTA_EXCEEDED')) {
          setErrorBanner({
            titulo: 'Cuota gratuita temporalmente alcanzada',
            detalles: [
              'Espera unos segundos antes de ejecutar un nuevo análisis.',
              'El Escudo Automático pausa escaneos redundantes para cuidar tu cuota.',
              'ShieldGuard AI sigue activo y listo para reintentar.',
            ],
          });
        } else {
          setErrorBanner({
            titulo: 'Error de conexión durante el análisis',
            detalles: [
              'No se pudo comunicar con el motor de análisis.',
              'Comprueba tu acceso a Internet e inténtalo nuevamente.',
              'ShieldGuard AI continúa protegido y sin cierres.',
            ],
          });
        }
      } finally {
        setIsScanning(false);
      }
    },
    [isElectron, recordAnalysisEntry],
  );

  const handleManualScreenScan = useCallback(
    async (originLabel?: string) => {
      if (isScanningRef.current) return;
      setErrorBanner(null);

      try {
        const frame = await captureScreenFrame();
        if (originLabel) {
          frame.sourceLabel = `${originLabel} · ${frame.sourceLabel}`;
        }
        await analyzeCapturedFrame(frame, true);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg === 'DISPLAY_MEDIA_UNSUPPORTED') {
          setErrorBanner({
            titulo: 'Captura de pantalla no disponible en este navegador',
            detalles: [
              'Usa "Subir Captura", pega una imagen con Ctrl + V o usa "Probar Phishing".',
              'En la versión compilada ShieldGuardAI.exe para Windows se usa desktopCapturer nativo.',
              'En Chrome o Edge de escritorio también puedes compartir pantalla con getDisplayMedia.',
            ],
          });
        } else if (
          msg.toLowerCase().includes('permission') ||
          msg.toLowerCase().includes('denied') ||
          msg.toLowerCase().includes('cancel')
        ) {
          setErrorBanner({
            titulo: 'Captura cancelada por el usuario',
            detalles: [
              'No se otorgó permiso para capturar la pantalla en esta solicitud.',
              'Vuelve a pulsar "Análisis Rápido" y selecciona una ventana o monitor.',
              'En Electron Windows (.exe) la captura es automática mediante desktopCapturer.',
            ],
          });
        } else {
          setErrorBanner({
            titulo: 'No se pudo iniciar la captura',
            detalles: [
              'Asegúrate de conceder permisos de captura de pantalla.',
              'También puedes subir o pegar (Ctrl + V) una imagen PNG/JPG.',
              'Verifica que no haya otra captura en curso.',
            ],
          });
        }
      }
    },
    [analyzeCapturedFrame],
  );

  // Global keyboard shortcut (Ctrl + Shift + S), Ctrl + V clipboard image paste, and Electron IPC hotkey (open without requiring sign-in)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleManualScreenScan('Atajo Ctrl+Shift+S');
      }
    };

    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT')
      ) {
        return;
      }
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void readImageFileAsFrame(file)
              .then((frame) => {
                frame.sourceLabel = 'Portapapeles (Ctrl + V)';
                return analyzeCapturedFrame(frame, true);
              })
              .catch(() => {
                setErrorBanner({
                  titulo: 'No se pudo leer la imagen del portapapeles',
                  detalles: [
                    'Copia nuevamente una captura con Win + Shift + S o Imprimir Pantalla.',
                    'Luego presiona Ctrl + V dentro de ShieldGuard AI.',
                    'También puedes usar el botón Subir Captura.',
                  ],
                });
              });
            return;
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('paste', onPaste);

    const unsubscribeElectron = window.shieldGuardElectron?.onHotkeyScan((origin) => {
      void handleManualScreenScan(origin || 'Atajo Global');
    });

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('paste', onPaste);
      if (unsubscribeElectron) unsubscribeElectron();
    };
  }, [handleManualScreenScan, analyzeCapturedFrame]);

  // Smart Auto Shield loop (checks every 20s; in Electron filters by enabledApps window titles)
  useEffect(() => {
    if (!autoShield) {
      setCountdownSec(AUTO_SHIELD_INTERVAL_SEC);
      return;
    }

    const timer = window.setInterval(() => {
      setCountdownSec((prev) => {
        if (prev > 1) return prev - 1;

        void (async () => {
          if (isScanningRef.current) return;
          if (isElectron && window.shieldGuardElectron) {
            try {
              const sources = await window.shieldGuardElectron.listDesktopSources();
              const matched = sources.find((s) =>
                isMonitoredWindowTitle(s.name, enabledApps),
              );
              if (matched) {
                const frame = await captureScreenFrame();
                frame.sourceLabel = `Escudo Auto (${matched.name.slice(0, 32)})`;
                await analyzeCapturedFrame(frame, false);
              }
            } catch {
              // Silent skip in background
            }
          }
        })();

        return AUTO_SHIELD_INTERVAL_SEC;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [autoShield, isElectron, enabledApps, analyzeCapturedFrame]);

  const executeToggleAutoShield = async () => {
    const next = !autoShield;
    setAutoShield(next);
    if (isElectron && window.shieldGuardElectron) {
      try {
        await window.shieldGuardElectron.saveDesktopConfig({ autoShield: next });
      } catch {
        // Ignore persistence error
      }
    }
  };

  const handleToggleAutoShield = () => {
    void executeToggleAutoShield();
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const frame = await readImageFileAsFrame(file);
      await analyzeCapturedFrame(frame, true);
    } catch {
      setErrorBanner({
        titulo: 'Archivo de imagen no válido',
        detalles: [
          'Selecciona una captura en formato PNG, JPG o WEBP.',
          'Comprueba que el archivo no esté dañado.',
          'Intenta nuevamente con otra imagen.',
        ],
      });
    }
  };

  const handleTestSimulation = async (variant: 'phishing' | 'safe') => {
    const frame = generatePhishingSampleFrame(variant);
    await analyzeCapturedFrame(frame, true);
  };

  const handleSaveElectronConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.shieldGuardElectron) return;
    try {
      await window.shieldGuardElectron.saveDesktopConfig({
        apiKey: electronApiKey.trim(),
        autoLaunch: electronAutoLaunch,
      });
      setElectronConfigStatus('Configuración guardada en %APPDATA%\\ShieldGuardAI\\config.json');
    } catch {
      setElectronConfigStatus('No se pudo guardar la configuración local.');
    }
  };

  const handleToggleElectronAutoLaunch = async () => {
    const next = !electronAutoLaunch;
    setElectronAutoLaunch(next);
    if (!window.shieldGuardElectron) return;
    try {
      await window.shieldGuardElectron.saveDesktopConfig({ autoLaunch: next });
      setElectronConfigStatus(
        next
          ? 'Inicio automático con Windows activado.'
          : 'Inicio automático con Windows desactivado.',
      );
    } catch {
      setElectronConfigStatus('No se pudo actualizar el inicio con Windows.');
    }
  };

  const handleOpenLink = (url: string) => {
    if (isElectron && window.shieldGuardElectron) {
      void window.shieldGuardElectron.openExternalUrl(url);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const handleAddAllowlistDomain = (domain: string) => {
    const clean = domain.trim().toLowerCase();
    if (!clean) return;
    setAllowlist((prev) => (prev.includes(clean) ? prev : [clean, ...prev]));
  };

  const handleRemoveAllowlistDomain = (domain: string) => {
    setAllowlist((prev) => prev.filter((item) => item !== domain));
  };

  const handleToggleApp = (appName: string) => {
    setEnabledApps((prev) =>
      prev.includes(appName)
        ? prev.filter((item) => item !== appName)
        : [...prev, appName],
    );
  };

  const counts = useMemo(() => summarizeRiskCounts(history), [history]);
  const latestScan = history[0] ?? null;
  const pendingAlarmCount = useMemo(() => countPendingAlarms(smartAlerts), [smartAlerts]);
  const systemContextSummary = useMemo(() => {
    const criticalAlarms = smartAlerts.filter(
      (a) => a.status !== 'resuelta' && a.priority === 'CRÍTICA',
    ).length;
    const topAlarmTitle = smartAlerts.find((a) => a.status !== 'resuelta')?.eventName ?? null;
    const ghostScore = ghostReport
      ? Math.round(
          (ghostReport.verifiedCount /
            Math.max(1, ghostReport.verifiedCount + ghostReport.attentionCount)) *
            100,
        )
      : null;
    return formatSystemContextSummary({
      totalScans: counts.TOTAL,
      dangerScans: counts.PELIGRO,
      suspiciousScans: counts.SOSPECHOSO,
      autoShield,
      pendingAlarms: pendingAlarmCount,
      criticalAlarms,
      ghostScore,
      topAlarmTitle,
    });
  }, [counts, autoShield, pendingAlarmCount, smartAlerts, ghostReport]);

  if (screenPhase === 'splash') {
    return (
      <MotionConfig reducedMotion="user">
        <SplashScreen isElectron={isElectron} onComplete={handleSplashComplete} />
      </MotionConfig>
    );
  }

  if (screenPhase === 'welcome') {
    return (
      <MotionConfig reducedMotion="user">
        <WelcomeScreen
          isElectron={isElectron}
          onContinueGuest={handleContinueGuest}
          onOpenSignIn={() => {
            void checkFirebaseAuthAvailability(true).then(setAuthAvailability);
            setAuthModal({
              open: true,
              initialView: 'login',
              featureLabel: 'Tu cuenta ShieldGuard AI',
            });
          }}
        />
        <AuthRequiredModal
          open={authModal.open}
          initialView={authModal.initialView}
          featureLabel={authModal.featureLabel}
          auth={authHandlers}
          onClose={handleCloseAuthModal}
          onAuthSuccess={handleAuthSuccess}
        />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`relative min-h-screen overflow-x-hidden text-slate-100 flex ${
          prefersReducedMotion ? '' : 'animate-[fadeIn_0.35s_ease-out]'
        }`}
      >
        <CyberBackdrop />

      {/* Hidden global file input so "Subir Captura" works from Inicio and Análisis */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleUploadFile}
        className="hidden"
      />

      {/* Desktop Left Sidebar Rail matching reference image */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col justify-between border-r border-sky-400/15 bg-[#040B1A]/85 px-4 py-6 backdrop-blur-xl">
        <div>
          {/* Centered Brand Emblem */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex w-full flex-col items-center text-center pb-5"
          >
            <div className="relative flex h-20 w-20 items-center justify-center">
              <div className="absolute inset-1 rounded-full bg-sky-500/25 blur-xl" />
              <img
                src="./icon.png"
                alt="ShieldGuard AI"
                className="relative h-18 w-18 object-contain drop-shadow-[0_0_20px_rgba(56,189,248,0.55)]"
              />
            </div>
            <span className="mt-2.5 text-lg font-bold tracking-tight text-white">
              ShieldGuard AI
            </span>
            <span className="text-[11px] font-medium text-sky-400/80">
              Forge Studio
            </span>
          </button>

          {/* Vertical Navigation */}
          <nav aria-label="Menú principal" className="mt-2 space-y-1">
            {NAV_ITEMS.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              const isVioletAccent =
                id === 'forgestudio' || id === 'ghost' || id === 'alerts';
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigateToTab(id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-all ${
                    isVioletAccent
                      ? active
                        ? 'border border-violet-400/55 bg-gradient-to-r from-violet-600/35 via-purple-600/20 to-transparent text-slate-100 shadow-[0_0_22px_-6px_rgba(168,85,247,0.75)]'
                        : 'border border-transparent text-slate-300/85 hover:bg-violet-500/12 hover:text-slate-100'
                      : active
                        ? 'border border-sky-400/45 bg-gradient-to-r from-sky-500/35 via-blue-600/20 to-transparent text-white shadow-[0_0_22px_-6px_rgba(56,189,248,0.75)]'
                        : 'border border-transparent text-slate-300/80 hover:bg-sky-500/10 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isVioletAccent
                          ? active
                            ? 'text-violet-300'
                            : 'text-slate-300/80'
                          : active
                            ? 'text-cyan-300'
                            : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate">{label}</span>
                  </span>
                  {id === 'alerts' && pendingAlarmCount > 0 && (
                    <span className="rounded-md border border-amber-400/50 bg-amber-950/60 px-1.5 py-0.5 font-mono tabular-nums text-[10px] font-bold text-amber-200">
                      {pendingAlarmCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Sidebar Status Card matching reference image */}
        <div className="mt-6 rounded-2xl border border-sky-400/20 bg-[#071226]/90 p-4">
          <div className="flex items-start gap-2.5">
            <span
              aria-hidden="true"
              className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                counts.PELIGRO > 0
                  ? 'bg-amber-400 shadow-[0_0_8px_#fbbf24]'
                  : 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
              }`}
            />
            <div>
              <p className="text-xs font-semibold text-white">
                {autoShield ? 'Escudo Activo' : 'Sistema Protegido'}
              </p>
              <p className="text-[11px] text-slate-400">
                {counts.PELIGRO > 0
                  ? `${counts.PELIGRO} amenaza(s) bloqueada(s)`
                  : 'Todo en orden'}
              </p>
            </div>
          </div>
          <svg
            viewBox="0 0 180 28"
            className="mt-3 h-7 w-full overflow-visible"
            aria-hidden="true"
          >
            <path
              d="M 0 20 L 65 20 L 75 16 L 84 23 L 94 18 L 112 20 L 122 14 L 130 5 L 138 24 L 146 17 L 154 20 L 180 20"
              fill="none"
              stroke="#38BDF8"
              strokeOpacity="0.8"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Workspace Header + Mobile Navigation */}
        <header className="border-b border-sky-400/10 bg-[#050B18]/65 backdrop-blur-md lg:border-b-0 lg:bg-transparent lg:backdrop-blur-none">
          <div className="mx-auto flex w-full max-w-[1320px] items-center justify-between gap-4 px-5 pt-5 pb-3 lg:px-8 lg:pt-7 lg:pb-4">
            <div className="flex items-center gap-3">
              <img
                src="./icon.png"
                alt="ShieldGuard AI"
                className="h-9 w-9 object-contain lg:hidden"
              />
              <div>
                <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-white">
                  ShieldGuard AI
                </h1>
                <p className="hidden sm:block text-xs sm:text-sm text-slate-300/85">
                  Tu seguridad, nuestra prioridad.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => setActiveTab('profile')}
                  title={`Ver Tu Perfil (${firebaseUser?.email || 'Cuenta'})`}
                  className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-violet-400/35 bg-[#0D0821]/85 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-400/60 hover:text-white whitespace-nowrap"
                >
                  <UserCircle2 className="h-3.5 w-3.5 text-cyan-300" />
                  <span className="max-w-[140px] truncate">
                    {profileDisplayNameOverride ||
                      firebaseUser?.displayName ||
                      firebaseUser?.email ||
                      'Tu Perfil'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setAuthModal({
                      open: true,
                      initialView: 'login',
                      featureLabel: 'Tu cuenta ShieldGuard AI',
                    })
                  }
                  className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-violet-400/40 bg-[#0D0821]/85 px-3 py-1.5 text-xs font-semibold text-violet-200 transition-colors hover:border-cyan-400/60 hover:text-white whitespace-nowrap"
                >
                  <LogIn className="h-3.5 w-3.5 text-cyan-300" />
                  <span>Iniciar sesión</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => navigateToTab('assistant')}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-[#081628]/85 px-3 py-1.5 text-xs font-medium text-emerald-300 shadow-[0_0_16px_-6px_rgba(52,211,153,0.5)] transition-colors hover:border-emerald-400/60 whitespace-nowrap"
              >
                <BrainCircuit className="h-4 w-4 text-emerald-400" />
                <span>IA Activa</span>
              </button>

              <button
                type="button"
                onClick={() => void handleManualScreenScan('Barra Superior')}
                disabled={isScanning}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-[0_0_18px_-4px_rgba(34,211,238,0.65)] transition-all hover:brightness-110 disabled:opacity-60 whitespace-nowrap"
              >
                <Monitor className="h-3.5 w-3.5" />
                <span>{isScanning ? 'Analizando...' : 'Analizar Pantalla'}</span>
              </button>
            </div>
          </div>

          {/* Mobile/Tablet Navigation Grid (< lg) */}
          <nav
            aria-label="Navegación móvil"
            className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 border-t border-sky-400/15 px-2.5 py-2 text-xs font-medium lg:hidden"
          >
            {NAV_ITEMS.map(({ id, label }) => {
              const active = activeTab === id;
              const isVioletAccent =
                id === 'forgestudio' || id === 'ghost' || id === 'alerts';
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigateToTab(id)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-center transition-colors whitespace-nowrap ${
                    isVioletAccent
                      ? active
                        ? 'border border-violet-400/55 bg-violet-600/30 text-slate-100'
                        : 'border border-transparent text-slate-300 hover:text-violet-200'
                      : active
                        ? 'border border-sky-400/45 bg-sky-500/25 text-white'
                        : 'border border-transparent text-slate-300'
                  }`}
                >
                  <span>{label}</span>
                  {id === 'alerts' && pendingAlarmCount > 0 && (
                    <span className="font-mono tabular-nums text-[10px] font-bold text-amber-300">
                      ({pendingAlarmCount})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </header>

        <main className="mx-auto w-full max-w-[1320px] flex-1 px-5 py-4 lg:px-8 lg:py-4">
          {alarmToastBanner && (
            <div
              role="status"
              className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/45 bg-[#190F1E]/95 p-4 backdrop-blur-md"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold tracking-wide text-amber-300">
                  SMART ALARM · {alarmToastBanner.priority}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-white">
                  {alarmToastBanner.eventName}
                </p>
                <p className="mt-0.5 text-xs text-slate-300">
                  {alarmToastBanner.recommendation}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('alerts');
                    setAlarmToastBanner(null);
                  }}
                  className="rounded-lg border border-violet-400/45 bg-violet-600/25 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-600/40"
                >
                  Ver Centro de Alertas
                </button>
                <button
                  type="button"
                  onClick={() => setAlarmToastBanner(null)}
                  className="rounded-lg px-2 py-1.5 text-xs text-slate-400 hover:text-white"
                >
                  Cerrar
                </button>
              </div>
            </div>
          )}

          {errorBanner && (
            <div
              role="alert"
              className="mb-5 rounded-2xl border border-red-500/45 bg-[#1B0E18]/90 p-4 backdrop-blur-md"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-sm font-semibold text-red-400">{errorBanner.titulo}</h2>
                  <ul className="mt-2 space-y-1 text-xs text-slate-200">
                    {errorBanner.detalles.map((line, i) => (
                      <li key={i}>• {line}</li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => setErrorBanner(null)}
                  className="text-xs font-medium text-slate-400 hover:text-white whitespace-nowrap shrink-0"
                >
                  Cerrar
                </button>
              </div>
            </div>
          )}

          {activeTab === 'home' && (
            <HomeDashboard
              counts={counts}
              autoShield={autoShield}
              isScanning={isScanning}
              countdownSec={countdownSec}
              latestScan={latestScan}
              history={history}
              enabledApps={enabledApps}
              allowlist={allowlist}
              onQuickScreenScan={() => void handleManualScreenScan('Análisis Rápido')}
              onUploadClick={() => fileInputRef.current?.click()}
              onTestPhishing={() => void handleTestSimulation('phishing')}
              onToggleAutoShield={handleToggleAutoShield}
              onOpenAnalyzerTab={() => setActiveTab('analysis')}
              onOpenAssistantTab={() => navigateToTab('assistant')}
              onOpenHistoryTab={() => setActiveTab('history')}
              onSelectHistoryItem={setActiveAlert}
            />
          )}

          {activeTab === 'analysis' && (
            <div className="space-y-6">
              {/* Screen Capture Controls Card */}
              <section className="rounded-2xl border border-sky-400/20 bg-[#0A1428]/75 p-6 backdrop-blur-xl shadow-[0_12px_36px_-18px_rgba(14,165,233,0.4)]">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      Inspección de Pantalla e Imágenes
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-300/85">
                      Captura tu monitor, sube una imagen o pega desde el portapapeles con{' '}
                      <span className="font-mono text-sky-300">Ctrl + V</span>.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                    <ClipboardPaste className="h-3.5 w-3.5 text-sky-400" />
                    <span className="font-mono">Ctrl + Shift + S</span>
                  </span>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleManualScreenScan('Centro de Análisis')}
                    disabled={isScanning}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-950 shadow-[0_0_20px_-4px_rgba(34,211,238,0.6)] transition-all hover:brightness-110 disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    <Monitor className="h-4 w-4" />
                    <span>
                      {isScanning ? 'Analizando Pantalla...' : 'Analizar Pantalla Ahora'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isScanning}
                    className="inline-flex items-center gap-2 rounded-xl border border-sky-400/25 bg-[#0E1B33]/80 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-200 transition-colors hover:border-sky-400/50 hover:bg-[#132544] disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    <Upload className="h-4 w-4 text-sky-400" />
                    <span>Subir Captura</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleTestSimulation('phishing')}
                    disabled={isScanning}
                    className="inline-flex items-center gap-2 rounded-xl border border-sky-400/25 bg-[#0E1B33]/80 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-200 transition-colors hover:border-sky-400/50 hover:bg-[#132544] disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    <ShieldAlert className="h-4 w-4 text-amber-400" />
                    <span>Probar Phishing</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleTestSimulation('safe')}
                    disabled={isScanning}
                    className="inline-flex items-center gap-2 rounded-xl border border-sky-400/25 bg-[#0E1B33]/80 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-200 transition-colors hover:border-sky-400/50 hover:bg-[#132544] disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    <ShieldCheck className="h-4 w-4 text-emerald-400" />
                    <span>Probar Sitio Seguro</span>
                  </button>
                </div>
              </section>

              <UrlAnalyzerPanel
                isElectron={isElectron}
                allowlist={allowlist}
                onAddAllowlistDomain={handleAddAllowlistDomain}
                onRecordResult={(analysis, sourceLabel) =>
                  recordAnalysisEntry(analysis, sourceLabel, undefined, false, true)
                }
                onError={setErrorBanner}
              />
            </div>
          )}

          {activeTab === 'assistant' && (
            <AiAssistantPanel
              isElectron={isElectron}
              messages={chatMessages}
              systemContextSummary={systemContextSummary}
              pendingAlarmCount={pendingAlarmCount}
              onAppendMessage={(msg) => setChatMessages((prev) => [...prev, msg])}
              onClearChat={() => setChatMessages([])}
              onGoToAnalyzer={() => setActiveTab('analysis')}
              onNavigateTab={(tab) => setActiveTab(tab)}
            />
          )}

          {activeTab === 'ghost' && (
            <GhostModePanel
              isElectron={isElectron}
              isAuditing={isAuditingGhost}
              report={ghostReport}
              onActivateGhostMode={handleActivateGhostMode}
              onOpenWindowsSettings={(target) => {
                void window.shieldGuardElectron?.openWindowsSettings?.(target);
              }}
            />
          )}

          {activeTab === 'alerts' && (
            <AlertCenterPanel
              isElectron={isElectron}
              settings={smartAlarmSettings}
              alerts={smartAlerts}
              lastCheckedAt={smartAlarmLastCheckedAt}
              monitoringModeLabel={smartAlarmModeLabel}
              lastOutcomes={smartAlarmOutcomes}
              isSweeping={isSweepingAlarms}
              onRunManualSweep={runSmartAlarmCheck}
              onUpdateSettings={(updater) => setSmartAlarmSettings(updater)}
              onMuteForMinutes={(minutes) =>
                setSmartAlarmSettings((prev) => ({
                  ...prev,
                  mutedUntil: computeMuteUntilIso(minutes),
                }))
              }
              onClearMute={() =>
                setSmartAlarmSettings((prev) => ({
                  ...prev,
                  mutedUntil: null,
                }))
              }
              onMarkReviewed={(id) =>
                setSmartAlerts((prev) =>
                  prev.map((a) => (a.id === id ? { ...a, status: 'revisada' } : a)),
                )
              }
              onMarkResolved={(id) =>
                setSmartAlerts((prev) =>
                  prev.map((a) => (a.id === id ? { ...a, status: 'resuelta' } : a)),
                )
              }
              onClearResolved={() =>
                setSmartAlerts((prev) => prev.filter((a) => a.status !== 'resuelta'))
              }
              onSelectWatchFolder={
                isElectron && window.shieldGuardElectron?.selectWatchFolder
                  ? async () => {
                      const folder = await window.shieldGuardElectron?.selectWatchFolder?.();
                      if (folder) {
                        setSmartAlarmSettings((prev) => ({
                          ...prev,
                          watchedFolders: prev.watchedFolders.includes(folder)
                            ? prev.watchedFolders
                            : [...prev.watchedFolders, folder],
                        }));
                      }
                    }
                  : undefined
              }
            />
          )}

          {activeTab === 'protection' && (
            <SettingsPanel
              mode="protection"
              isElectron={isElectron}
              autoShield={autoShield}
              onToggleAutoShield={handleToggleAutoShield}
              enabledApps={enabledApps}
              onToggleApp={handleToggleApp}
              onResetApps={() => setEnabledApps([...MONITORED_APPS])}
              allowlist={allowlist}
              onAddAllowlistDomain={handleAddAllowlistDomain}
              onRemoveAllowlistDomain={handleRemoveAllowlistDomain}
              onResetAllowlist={() => setAllowlist(DEFAULT_ALLOWLIST)}
              electronApiKey={electronApiKey}
              onChangeElectronApiKey={setElectronApiKey}
              onSaveElectronConfig={handleSaveElectronConfig}
              electronConfigStatus={electronConfigStatus}
              onOpenExternalUrl={handleOpenLink}
            />
          )}

          {activeTab === 'history' && (
            <HistoryPanel
              history={history}
              onSelectEntry={setActiveAlert}
              onClearHistory={() => setHistory([])}
              onRunVerificationSample={() => void handleTestSimulation('safe')}
              isScanning={isScanning}
            />
          )}

          {activeTab === 'feedback' && (
            <FeedbackPanel
              items={feedbackItems}
              onAddFeedback={(item) => setFeedbackItems((prev) => [item, ...prev])}
              onToggleVote={(id) => setFeedbackItems((prev) => toggleFeedbackVote(prev, id))}
              onDeleteFeedback={(id) =>
                setFeedbackItems((prev) => prev.filter((item) => item.id !== id))
              }
            />
          )}

          {activeTab === 'profile' && (
            <ProfilePanel
              firebaseUser={firebaseUser}
              isAuthenticated={isAuthenticated}
              authAvailability={authAvailability}
              totalScans={counts.TOTAL}
              blockedThreats={counts.PELIGRO}
              autoShield={autoShield}
              onContinueWithMicrosoft={signInWithFirebaseMicrosoft}
              onOpenSignIn={() => {
                void checkFirebaseAuthAvailability(true).then(setAuthAvailability);
                setAuthModal({
                  open: true,
                  initialView: 'login',
                  featureLabel: 'Tu cuenta ShieldGuard AI',
                });
              }}
              onSignOut={handleSignOut}
              onProfileUpdated={(newName) => setProfileDisplayNameOverride(newName)}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsPanel
              mode="settings"
              isElectron={isElectron}
              enabledApps={enabledApps}
              onToggleApp={handleToggleApp}
              onResetApps={() => setEnabledApps([...MONITORED_APPS])}
              allowlist={allowlist}
              onAddAllowlistDomain={handleAddAllowlistDomain}
              onRemoveAllowlistDomain={handleRemoveAllowlistDomain}
              onResetAllowlist={() => setAllowlist(DEFAULT_ALLOWLIST)}
              electronApiKey={electronApiKey}
              onChangeElectronApiKey={setElectronApiKey}
              electronAutoLaunch={electronAutoLaunch}
              onToggleElectronAutoLaunch={() => void handleToggleElectronAutoLaunch()}
              onSaveElectronConfig={handleSaveElectronConfig}
              electronConfigStatus={electronConfigStatus}
              onOpenExternalUrl={handleOpenLink}
              userEmail={firebaseUser?.email ?? null}
              isAuthenticated={isAuthenticated}
              emailVerified={Boolean(firebaseUser?.emailVerified)}
              authAvailability={authAvailability}
              onOpenSignIn={() => {
                void checkFirebaseAuthAvailability(true).then(setAuthAvailability);
                setAuthModal({
                  open: true,
                  initialView: 'login',
                  featureLabel: 'Tu cuenta ShieldGuard AI',
                });
              }}
              onSignOut={() => void handleSignOut()}
              onResendVerification={async () => {
                await resendFirebaseVerificationEmail();
              }}
            />
          )}

          {activeTab === 'forgestudio' && (
            <ForgeStudioPanel onOpenExternalUrl={handleOpenLink} />
          )}
        </main>

        <footer className="border-t border-sky-400/10 py-4 text-center text-xs text-slate-400/80">
          <span>© 2026 Forge Estudio · ShieldGuard AI · Protección Antiphishing para Windows</span>
        </footer>
      </div>

      <RiskAlertModal result={activeAlert} onClose={() => setActiveAlert(null)} />
      <AuthRequiredModal
        open={authModal.open}
        initialView={authModal.initialView}
        featureLabel={authModal.featureLabel}
        auth={authHandlers}
        onClose={handleCloseAuthModal}
        onAuthSuccess={handleAuthSuccess}
      />
      </div>
    </MotionConfig>
  );
}
