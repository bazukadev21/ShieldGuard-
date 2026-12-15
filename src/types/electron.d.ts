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
  }) => Promise<{ reply: string }>;
  getDesktopConfig: () => Promise<ElectronDesktopConfig>;
  saveDesktopConfig: (config: Partial<ElectronDesktopConfig>) => Promise<ElectronDesktopConfig>;
  showAlertWindowFocus: () => void;
  hideToTray: () => void;
  minimizeWindow?: () => void;
  toggleMaximizeWindow?: () => void;
  openExternalUrl: (url: string) => Promise<boolean>;
  onHotkeyScan: (callback: (origin: string) => void) => () => void;
}

declare global {
  interface Window {
    shieldGuardElectron?: ShieldGuardElectronBridge;
  }
}
