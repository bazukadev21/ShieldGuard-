import type {
  GhostModeReport,
  SmartAlarmSource,
  SmartAlarmSweepResult,
} from '../utils/ghostAndAlarm';

export interface ElectronCapturedScreen {
  imageBase64: string;
  mimeType: string;
  sourceName: string;
}

export interface ElectronDesktopSource {
  id: string;
  name: string;
}

export interface ElectronDesktopConfig {
  apiKey: string;
  autoShield: boolean;
  autoLaunch?: boolean;
}

export interface ElectronAuthStatusProbe {
  checkedAt: string;
  authorizedDomains: string[];
  emailEnabled: boolean;
  microsoftEnabled: boolean;
  githubEnabled: boolean;
}

export type WindowsPrivacySettingsTarget =
  | 'camera'
  | 'microphone'
  | 'location'
  | 'defender'
  | 'firewall'
  | 'startup';

export interface ShieldGuardElectronBridge {
  isElectron: boolean;
  platform: string;
  captureScreen: () => Promise<ElectronCapturedScreen>;
  listDesktopSources: () => Promise<ElectronDesktopSource[]>;
  analyzeDesktopImage: (payload: {
    imageBase64: string;
    mimeType: string;
    contextNote?: string;
  }) => Promise<unknown>;
  analyzeDesktopText: (payload: { content: string }) => Promise<unknown>;
  chatWithAssistant: (payload: {
    message: string;
    history?: Array<{ role: 'user' | 'assistant'; text: string }>;
    mode?: string;
    systemContext?: string;
  }) => Promise<{ reply: string }>;
  getDesktopConfig: () => Promise<ElectronDesktopConfig>;
  saveDesktopConfig: (config: Partial<ElectronDesktopConfig>) => Promise<ElectronDesktopConfig>;
  showAlertWindowFocus: () => void;
  hideToTray: () => void;
  minimizeWindow?: () => void;
  toggleMaximizeWindow?: () => void;
  openExternalUrl: (url: string) => Promise<boolean>;
  getAuthStatus?: () => Promise<ElectronAuthStatusProbe>;
  runGhostAudit?: () => Promise<GhostModeReport>;
  runSmartAlarmSweep?: (
    prevState: Record<string, unknown>,
    options: {
      enabledSources: Record<SmartAlarmSource, boolean>;
      watchedFolders: string[];
    },
  ) => Promise<SmartAlarmSweepResult>;
  selectWatchFolder?: () => Promise<string | null>;
  notifySmartAlarm?: (payload: {
    title: string;
    body: string;
    priority: string;
  }) => Promise<boolean>;
  openWindowsSettings?: (target: WindowsPrivacySettingsTarget) => Promise<boolean>;
  onHotkeyScan: (callback: (origin: string) => void) => () => void;
}

declare global {
  interface Window {
    shieldGuardElectron?: ShieldGuardElectronBridge;
  }
}
