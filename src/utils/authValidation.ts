export type ProtectedAiFeatureId =
  | 'assistant'
  | 'deep_url_ai'
  | 'screen_scan_ai'
  | 'auto_shield_ai';

export const PROTECTED_FEATURE_LABELS: Record<ProtectedAiFeatureId, string> = {
  assistant: 'ShieldBot AI',
  deep_url_ai: 'Análisis Profundo IA',
  screen_scan_ai: 'Análisis Inteligente de Pantalla',
  auto_shield_ai: 'Escudo Automático Inteligente',
};

export function isValidAuthEmail(rawEmail: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail.trim());
}

export function validateEmailPasswordDraft(input: {
  mode: 'login' | 'signup' | 'reset';
  email: string;
  password?: string;
  confirmPassword?: string;
}): { valid: boolean; error?: string } {
  if (!isValidAuthEmail(input.email)) {
    return { valid: false, error: 'Ingresa un correo electrónico válido.' };
  }

  if (input.mode === 'reset') {
    return { valid: true };
  }

  const password = input.password ?? '';
  if (password.length < 6) {
    return {
      valid: false,
      error: 'La contraseña debe tener al menos 6 caracteres.',
    };
  }

  if (input.mode === 'signup' && password !== (input.confirmPassword ?? '')) {
    return { valid: false, error: 'Las contraseñas no coinciden.' };
  }

  return { valid: true };
}

export function validateDisplayNameDraft(rawName: string): {
  valid: boolean;
  value: string;
  error?: string;
} {
  const cleaned = rawName.trim().replace(/\s+/g, ' ');
  if (cleaned.length < 2) {
    return {
      valid: false,
      value: cleaned,
      error: 'El alias debe tener al menos 2 caracteres.',
    };
  }
  if (cleaned.length > 120) {
    return {
      valid: false,
      value: cleaned.slice(0, 120),
      error: 'El alias no puede superar los 120 caracteres.',
    };
  }
  return { valid: true, value: cleaned };
}

export function getProviderDisplayMeta(providerId?: string | null): {
  label: string;
  shortLabel: string;
  isMicrosoft: boolean;
} {
  const id = (providerId || '').toLowerCase();
  if (id === 'microsoft.com') {
    return {
      label: 'Cuenta Microsoft (Personal / Escolar / Laboral)',
      shortLabel: 'Microsoft OAuth',
      isMicrosoft: true,
    };
  }
  if (id === 'github.com') {
    return {
      label: 'Cuenta GitHub',
      shortLabel: 'GitHub OAuth',
      isMicrosoft: false,
    };
  }
  if (id === 'password') {
    return {
      label: 'Correo electrónico verificado',
      shortLabel: 'Correo y contraseña',
      isMicrosoft: false,
    };
  }
  return {
    label: 'Sesión Local Gratuita',
    shortLabel: 'Invitado Local',
    isMicrosoft: false,
  };
}

export function mapFirebaseAuthErrorToSpanish(
  errorCodeOrMessage: string,
  providerLabel?: string,
): string {
  const code = errorCodeOrMessage.toLowerCase();
  if (code.includes('auth/invalid-email')) {
    return 'El formato del correo electrónico no es válido.';
  }
  if (
    code.includes('auth/invalid-credential') ||
    code.includes('auth/wrong-password') ||
    code.includes('auth/user-not-found')
  ) {
    return 'Correo o contraseña incorrectos. Verifica tus datos e inténtalo nuevamente.';
  }
  if (code.includes('auth/email-already-in-use')) {
    return 'Ya existe una cuenta registrada con este correo electrónico.';
  }
  if (code.includes('auth/weak-password')) {
    return 'La contraseña es demasiado débil. Usa al menos 6 caracteres.';
  }
  if (code.includes('auth/too-many-requests')) {
    return 'Demasiados intentos seguidos. Espera unos minutos antes de reintentar.';
  }
  if (code.includes('auth/operation-not-supported-in-this-environment')) {
    return 'Este entorno no permite ventanas emergentes de Firebase (se requiere origen HTTP/HTTPS autorizado).';
  }
  if (code.includes('auth/unauthorized-domain')) {
    return 'Este dominio aún no está autorizado en Firebase Console -> Authentication -> Settings -> Authorized domains (agrega localhost si usas PC/Electron).';
  }
  if (code.includes('auth/cancelled-popup-request')) {
    return 'Se canceló la solicitud emergente anterior. Espera un momento e inténtalo nuevamente.';
  }
  if (code.includes('auth/popup-closed-by-user') || code.includes('auth/user-cancelled')) {
    return `Se canceló o cerró la ventana de ${providerLabel || 'inicio de sesión'} antes de completar la autorización.`;
  }
  if (code.includes('auth/popup-blocked')) {
    return 'El navegador bloqueó la ventana emergente de Microsoft. Permite ventanas emergentes e inténtalo de nuevo.';
  }
  if (
    code.includes('auth/account-exists-with-different-credential') ||
    code.includes('auth/credential-already-in-use')
  ) {
    return 'Este correo ya está registrado con otro método de acceso. Inicia sesión con ese método primero.';
  }
  if (code.includes('password_login_disabled')) {
    return 'El acceso con correo y contraseña aún está pendiente de activación en Firebase Console -> Authentication -> Sign-in method.';
  }
  if (code.includes('auth/operation-not-allowed') || code.includes('operation_not_allowed')) {
    return `El proveedor ${providerLabel || 'de autenticación'} aún no está habilitado en Firebase Console -> Authentication -> Sign-in method.`;
  }
  if (code.includes('auth/network-request-failed')) {
    return 'Error de red al conectar con Firebase o Microsoft. Revisa tu conexión a Internet.';
  }
  return 'No se pudo completar la autenticación. Inténtalo nuevamente en unos segundos.';
}

export interface FirebaseProviderAvailability {
  checked: boolean;
  checkedAt: string | null;
  allDisabled: boolean;
  authorizedDomainOk: boolean;
  hostname: string;
  providers: {
    email: boolean;
    microsoft: boolean;
    github: boolean;
  };
  reason: string | null;
}

export const AUTH_COMING_SOON_TITLE = 'INICIO DE SESIÓN PRÓXIMAMENTE';
export const AUTH_COMING_SOON_MESSAGE =
  'Estamos mejorando nuestro sistema de autenticación para ofrecerte una experiencia segura';

export const DEFAULT_AUTH_AVAILABILITY_PENDING: FirebaseProviderAvailability = {
  checked: false,
  checkedAt: null,
  allDisabled: true,
  authorizedDomainOk: false,
  hostname: '',
  providers: {
    email: false,
    microsoft: false,
    github: false,
  },
  reason: AUTH_COMING_SOON_MESSAGE,
};

export function deriveAuthAvailabilityState(input: {
  checkedAt: string;
  hostname: string;
  authorizedDomains: string[];
  emailEnabled: boolean;
  microsoftEnabled: boolean;
  githubEnabled: boolean;
}): FirebaseProviderAvailability {
  const cleanHost = input.hostname.trim().toLowerCase();
  const normalizedDomains = input.authorizedDomains.map((d) => d.trim().toLowerCase());
  const authorizedDomainOk =
    cleanHost.length === 0 ||
    normalizedDomains.some(
      (domain) => cleanHost === domain || cleanHost.endsWith(`.${domain}`),
    );

  const email = Boolean(input.emailEnabled);
  const microsoft = Boolean(input.microsoftEnabled && authorizedDomainOk);
  const github = Boolean(input.githubEnabled && authorizedDomainOk);
  const allDisabled = !email && !microsoft && !github;

  let reason: string | null = null;
  if (allDisabled) {
    reason = AUTH_COMING_SOON_MESSAGE;
  } else if (!authorizedDomainOk && (input.microsoftEnabled || input.githubEnabled)) {
    reason = `El dominio actual (${cleanHost}) aún no está autorizado en Firebase Authentication para OAuth.`;
  }

  return {
    checked: true,
    checkedAt: input.checkedAt,
    allDisabled,
    authorizedDomainOk,
    hostname: cleanHost,
    providers: {
      email,
      microsoft,
      github,
    },
    reason,
  };
}

