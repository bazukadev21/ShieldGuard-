export interface CapturedFrame {
  imageBase64: string;
  mimeType: string;
  sourceLabel: string;
  previewUrl: string;
}

export async function captureScreenFrame(): Promise<CapturedFrame> {
  if (window.shieldGuardElectron?.isElectron) {
    const result = await window.shieldGuardElectron.captureScreen();
    return {
      imageBase64: result.imageBase64,
      mimeType: result.mimeType || 'image/jpeg',
      sourceLabel: result.sourceName || 'Escritorio Windows (desktopCapturer)',
      previewUrl: `data:${result.mimeType || 'image/jpeg'};base64,${result.imageBase64}`,
    };
  }

  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
    throw new Error('DISPLAY_MEDIA_UNSUPPORTED');
  }

  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { frameRate: 1 },
    audio: false,
  });

  try {
    const video = document.createElement('video');
    video.srcObject = stream;
    video.muted = true;
    await video.play();

    await new Promise<void>((resolve) => {
      if (video.readyState >= 2) {
        resolve();
      } else {
        video.onloadeddata = () => resolve();
      }
    });

    const maxW = 1600;
    const scale = video.videoWidth > maxW ? maxW / video.videoWidth : 1;
    const width = Math.max(1, Math.round(video.videoWidth * scale));
    const height = Math.max(1, Math.round(video.videoHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('No se pudo inicializar el lienzo de captura.');
    }
    ctx.drawImage(video, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    const imageBase64 = dataUrl.replace(/^data:image\/\w+;base64,/, '');

    return {
      imageBase64,
      mimeType: 'image/jpeg',
      sourceLabel: 'Captura en Vivo (Navegador)',
      previewUrl: dataUrl,
    };
  } finally {
    stream.getTracks().forEach((track) => track.stop());
  }
}

export async function readImageFileAsFrame(file: File): Promise<CapturedFrame> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.readAsDataURL(file);
  });

  const mimeMatch = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';
  const imageBase64 = dataUrl.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');

  return {
    imageBase64,
    mimeType,
    sourceLabel: `Archivo: ${file.name}`,
    previewUrl: dataUrl,
  };
}

export function generatePhishingSampleFrame(variant: 'phishing' | 'safe'): CapturedFrame {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext('2d')!;

  // Browser chrome background
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 1280, 76);

  // Address bar
  ctx.fillStyle = '#090d16';
  ctx.fillRect(140, 20, 980, 38);
  ctx.font = '18px monospace';
  ctx.fillStyle = variant === 'phishing' ? '#f87171' : '#34d399';
  const urlText =
    variant === 'phishing'
      ? 'http://banco-santander-verificacion-urgente.xyz/login/otp-bloqueo'
      : 'https://forgestudio.dev/shieldguard-ai';
  ctx.fillText(urlText, 160, 45);

  if (variant === 'phishing') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(360, 140, 560, 480);

    ctx.fillStyle = '#dc2626';
    ctx.fillRect(360, 140, 560, 78);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('AVISO URGENTE: CUENTA SUSPENDIDA', 392, 188);

    ctx.fillStyle = '#111827';
    ctx.font = '19px sans-serif';
    ctx.fillText('Detectamos un acceso no autorizado. Ingrese su clave', 395, 265);
    ctx.fillText('y código SMS en los próximos 10 minutos o perderá sus fondos.', 395, 295);

    ctx.strokeStyle = '#9ca3af';
    ctx.strokeRect(395, 340, 490, 46);
    ctx.fillStyle = '#6b7280';
    ctx.fillText('Usuario / Tarjeta de Débito', 412, 370);

    ctx.strokeRect(395, 408, 490, 46);
    ctx.fillText('PIN secreto y código SMS (6 dígitos)', 412, 438);

    ctx.fillStyle = '#dc2626';
    ctx.fillRect(395, 486, 490, 52);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('DESBLOQUEAR CUENTA AHORA', 495, 519);
  } else {
    ctx.fillStyle = '#111827';
    ctx.fillRect(240, 140, 800, 460);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('Forge Studio · ShieldGuard AI', 290, 210);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '20px sans-serif';
    ctx.fillText('Repositorio oficial Open Source en GitHub (HTTPS verificado).', 290, 260);
    ctx.fillText('Releases verificados para Windows 10 y Windows 11.', 290, 300);
  }

  const dataUrl = canvas.toDataURL('image/png');
  return {
    imageBase64: dataUrl.replace(/^data:image\/\w+;base64,/, ''),
    mimeType: 'image/png',
    sourceLabel:
      variant === 'phishing'
        ? 'Simulación: Alerta Bancaria Phishing'
        : 'Simulación: Sitio Oficial Verificado',
    previewUrl: dataUrl,
  };
}
