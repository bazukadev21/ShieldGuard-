const { execFile } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const SUSPICIOUS_EXECUTABLE_EXTS = new Set([
  '.exe',
  '.bat',
  '.cmd',
  '.ps1',
  '.vbs',
  '.msi',
  '.scr',
  '.lnk',
  '.js',
  '.hta',
]);

const WINDOWS_SETTINGS_ALLOWLIST = {
  camera: 'ms-settings:privacy-webcam',
  microphone: 'ms-settings:privacy-microphone',
  location: 'ms-settings:privacy-location',
  defender: 'windowsdefender://threat/',
  firewall: 'ms-settings:windowsdefender',
  startup: 'ms-settings:startupapps',
};

function runPowerShellJson(scriptBody, timeoutMs = 8000) {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') {
      resolve({ ok: false, error: 'NOT_WINDOWS', data: null });
      return;
    }

    const wrapped = `$ErrorActionPreference = 'SilentlyContinue'\n${scriptBody}`;
    const encoded = Buffer.from(wrapped, 'utf16le').toString('base64');

    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
      { timeout: timeoutMs, maxBuffer: 2 * 1024 * 1024, windowsHide: true },
      (err, stdout) => {
        if (err) {
          resolve({ ok: false, error: err.message || 'POWERSHELL_ERROR', data: null });
          return;
        }
        const trimmed = String(stdout || '').trim();
        if (!trimmed) {
          resolve({ ok: true, error: null, data: null });
          return;
        }
        try {
          resolve({ ok: true, error: null, data: JSON.parse(trimmed) });
        } catch {
          resolve({ ok: false, error: 'INVALID_JSON_OUTPUT', data: null });
        }
      },
    );
  });
}

function fileTimeTicksToIso(ticks) {
  const num = Number(ticks);
  if (!Number.isFinite(num) || num <= 0) return null;
  // Windows FILETIME starts Jan 1, 1601 in 100ns ticks; Unix epoch starts Jan 1, 1970
  const unixMs = num / 10000 - 11644473600000;
  if (!Number.isFinite(unixMs) || unixMs <= 0) return null;
  try {
    return new Date(unixMs).toISOString();
  } catch {
    return null;
  }
}

function normalizeConsentEntries(rawEntries, sensor) {
  const arr = Array.isArray(rawEntries) ? rawEntries : rawEntries ? [rawEntries] : [];
  const results = [];
  for (const item of arr) {
    if (!item || typeof item !== 'object') continue;
    const rawName = String(item.Name || '').trim();
    if (!rawName) continue;
    const start = Number(item.Start || 0);
    const stop = Number(item.Stop || 0);
    const currentlyInUse = start > 0 && (stop === 0 || start > stop);
    const lastUsedIso = fileTimeTicksToIso(start);
    const displayApp = rawName.includes('#') ? rawName.split('#').pop() : rawName;
    results.push({
      id: `${sensor}-${rawName}`.slice(0, 120),
      appName: displayApp || rawName,
      sensor,
      lastAccessedAt: lastUsedIso,
      currentlyInUse,
      source: `HKCU\\...\\ConsentStore\\${sensor}`,
      statusNote: currentlyInUse
        ? 'Uso activo detectado en Windows'
        : lastUsedIso
          ? 'Uso reciente registrado por Windows'
          : 'Sin registro reciente de uso',
    });
  }
  return results;
}

async function runGhostPrivacyAudit() {
  const executedAt = new Date().toISOString();
  const checks = [];
  const sensitiveApps = [];
  const recommendations = [];

  if (process.platform !== 'win32') {
    checks.push({
      id: 'win-platform-required',
      category: 'system',
      label: 'Auditoría de Privacidad del Sistema Windows',
      status: 'unavailable',
      summary: `Entorno actual (${process.platform}) distinto de Windows`,
      detail: 'El análisis del Registro de Windows (CapabilityAccessManager) solo está disponible en Windows 10 y Windows 11.',
      source: 'Electron Main Process',
      timestamp: executedAt,
    });
    return {
      executedAt,
      environment: 'windows_electron',
      overallStatus: 'partial_verification',
      verifiedCount: 0,
      attentionCount: 0,
      unavailableCount: 1,
      checks,
      sensitiveApps,
      recommendations: ['Ejecuta ShieldGuard AI en Windows 10 o Windows 11 para inspeccionar permisos nativos.'],
    };
  }

  const psAuditScript = `
function Read-Consent($sensor) {
  $base = "HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore\\$sensor"
  if (!(Test-Path $base)) { return @{ exists = $false; value = $null; entries = @() } }
  $root = Get-ItemProperty -Path $base -ErrorAction SilentlyContinue
  $entries = @()
  Get-ChildItem -Path $base -ErrorAction SilentlyContinue | ForEach-Object {
    if ($_.PSChildName -eq 'NonPackaged') {
      Get-ChildItem -Path $_.PSPath -ErrorAction SilentlyContinue | ForEach-Object {
        $p = Get-ItemProperty -Path $_.PSPath -ErrorAction SilentlyContinue
        $entries += @{ Name = $_.PSChildName; Start = [double]($p.LastUsedTimeStart); Stop = [double]($p.LastUsedTimeStop) }
      }
    } else {
      $p = Get-ItemProperty -Path $_.PSPath -ErrorAction SilentlyContinue
      $entries += @{ Name = $_.PSChildName; Start = [double]($p.LastUsedTimeStart); Stop = [double]($p.LastUsedTimeStop) }
    }
  }
  return @{ exists = $true; value = $root.Value; entries = $entries }
}
$advPath = "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\AdvertisingInfo"
$advEnabled = $null
if (Test-Path $advPath) {
  $advProps = Get-ItemProperty -Path $advPath -ErrorAction SilentlyContinue
  $advEnabled = $advProps.Enabled
}
$mp = $null
try {
  $mpStatus = Get-MpComputerStatus -ErrorAction Stop
  $mp = @{ AntivirusEnabled = $mpStatus.AntivirusEnabled; RealTimeProtectionEnabled = $mpStatus.RealTimeProtectionEnabled }
} catch { $mp = $null }
@{
  webcam = Read-Consent 'webcam'
  microphone = Read-Consent 'microphone'
  location = Read-Consent 'location'
  advertisingIdEnabled = $advEnabled
  defender = $mp
} | ConvertTo-Json -Depth 5 -Compress
`;

  const res = await runPowerShellJson(psAuditScript, 9000);
  if (!res.ok || !res.data || typeof res.data !== 'object') {
    checks.push({
      id: 'win-registry-probe',
      category: 'system',
      label: 'Registro de Privacidad Windows (CapabilityAccessManager)',
      status: 'unavailable',
      summary: 'No se pudo consultar el registro local',
      detail: 'Windows o una directiva del sistema restringió la lectura de CapabilityAccessManager.',
      source: 'PowerShell Registry',
      timestamp: executedAt,
    });
    return {
      executedAt,
      environment: 'windows_electron',
      overallStatus: 'partial_verification',
      verifiedCount: 0,
      attentionCount: 0,
      unavailableCount: 1,
      checks,
      sensitiveApps,
      recommendations: ['Verifica tus permisos desde Configuración de Windows -> Privacidad y seguridad.'],
    };
  }

  const d = res.data;
  const sensorDefs = [
    { key: 'webcam', category: 'camera', label: 'Acceso a Cámara (Windows)' },
    { key: 'microphone', category: 'microphone', label: 'Acceso a Micrófono (Windows)' },
    { key: 'location', category: 'location', label: 'Acceso a Ubicación (Windows)' },
  ];

  for (const sDef of sensorDefs) {
    const info = d[sDef.key];
    if (!info || !info.exists) {
      checks.push({
        id: `sensor-${sDef.key}`,
        category: sDef.category,
        label: sDef.label,
        status: 'unavailable',
        summary: 'Clave de registro no presente',
        detail: `No existe la clave ConsentStore\\${sDef.key} en HKCU.`,
        source: 'Windows Registry',
        timestamp: executedAt,
      });
      continue;
    }

    const apps = normalizeConsentEntries(info.entries, sDef.category);
    const activeApps = apps.filter((a) => a.currentlyInUse);
    const recentApps = apps
      .filter((a) => a.lastAccessedAt)
      .sort((a, b) => String(b.lastAccessedAt).localeCompare(String(a.lastAccessedAt)))
      .slice(0, 6);

    sensitiveApps.push(...activeApps, ...recentApps.filter((r) => !r.currentlyInUse).slice(0, 4));

    if (activeApps.length > 0) {
      checks.push({
        id: `sensor-${sDef.key}`,
        category: sDef.category,
        label: sDef.label,
        status: 'attention',
        summary: `${activeApps.length} app(s) usando el sensor ahora`,
        detail: `Aplicación(es) con uso activo registrado: ${activeApps.map((a) => a.appName).join(', ')}.`,
        source: `HKCU\\...\\ConsentStore\\${sDef.key}`,
        timestamp: executedAt,
      });
      recommendations.push(
        `Confirma que reconoces a ${activeApps.map((a) => a.appName).join(', ')} utilizando tu ${sDef.label.toLowerCase()}.`,
      );
    } else {
      const globalVal = String(info.value || 'Desconocido');
      checks.push({
        id: `sensor-${sDef.key}`,
        category: sDef.category,
        label: sDef.label,
        status: 'verified_ok',
        summary: `Sin uso activo · Política global: ${globalVal}`,
        detail: `Se verificaron ${apps.length} registro(s) en ConsentStore\\${sDef.key}. Ninguna aplicación tiene sesión activa en este momento.`,
        source: `HKCU\\...\\ConsentStore\\${sDef.key}`,
        timestamp: executedAt,
      });
    }
  }

  if (d.advertisingIdEnabled === 1 || d.advertisingIdEnabled === true) {
    checks.push({
      id: 'privacy-ad-id',
      category: 'privacy_setting',
      label: 'ID de publicidad de Windows',
      status: 'attention',
      summary: 'Activado para apps de Windows',
      detail: 'El identificador de publicidad está habilitado en HKCU\\...\\AdvertisingInfo.',
      source: 'Windows Registry',
      timestamp: executedAt,
    });
    recommendations.push('Puedes desactivar el ID de publicidad en Privacidad y seguridad -> General de Windows.');
  } else if (d.advertisingIdEnabled === 0 || d.advertisingIdEnabled === false) {
    checks.push({
      id: 'privacy-ad-id',
      category: 'privacy_setting',
      label: 'ID de publicidad de Windows',
      status: 'verified_ok',
      summary: 'Desactivado',
      detail: 'El rastreo por ID de publicidad de Windows está deshabilitado.',
      source: 'Windows Registry',
      timestamp: executedAt,
    });
  } else {
    checks.push({
      id: 'privacy-ad-id',
      category: 'privacy_setting',
      label: 'ID de publicidad de Windows',
      status: 'unavailable',
      summary: 'Valor no encontrado',
      detail: 'No se encontró configuración explícita de AdvertisingInfo.',
      source: 'Windows Registry',
      timestamp: executedAt,
    });
  }

  if (d.defender && typeof d.defender === 'object') {
    const rtpOk = Boolean(d.defender.AntivirusEnabled && d.defender.RealTimeProtectionEnabled);
    checks.push({
      id: 'win-defender-privacy',
      category: 'system',
      label: 'Microsoft Defender (Protección base)',
      status: rtpOk ? 'verified_ok' : 'attention',
      summary: rtpOk ? 'Protección en tiempo real activa' : 'Protección en tiempo real desactivada',
      detail: rtpOk
        ? 'AntivirusEnabled y RealTimeProtectionEnabled reportaron True.'
        : 'Microsoft Defender reportó protección en tiempo real inactiva.',
      source: 'Get-MpComputerStatus',
      timestamp: executedAt,
    });
  } else {
    checks.push({
      id: 'win-defender-privacy',
      category: 'system',
      label: 'Microsoft Defender (Protección base)',
      status: 'unavailable',
      summary: 'No disponible o gestionado por otro antivirus',
      detail: 'Get-MpComputerStatus no devolvió estado.',
      source: 'Get-MpComputerStatus',
      timestamp: executedAt,
    });
  }

  let verifiedCount = 0;
  let attentionCount = 0;
  let unavailableCount = 0;
  for (const c of checks) {
    if (c.status === 'verified_ok') verifiedCount += 1;
    else if (c.status === 'attention') attentionCount += 1;
    else unavailableCount += 1;
  }

  const overallStatus =
    attentionCount > 0 ? 'attention_needed' : unavailableCount > 0 ? 'partial_verification' : 'protected';

  return {
    executedAt,
    environment: 'windows_electron',
    overallStatus,
    verifiedCount,
    attentionCount,
    unavailableCount,
    checks,
    sensitiveApps,
    recommendations:
      recommendations.length > 0
        ? recommendations
        : ['Auditoría completada sin accesos activos inesperados a sensores sensibles.'],
  };
}

async function scanWatchedFolders(watchedFolders, prevWatchedSnapshot = {}) {
  const folders = Array.isArray(watchedFolders)
    ? watchedFolders.filter((p) => typeof p === 'string' && p.trim().length > 0).slice(0, 6)
    : [];
  if (folders.length === 0) {
    return {
      outcome: {
        source: 'watched_folders',
        label: 'Carpetas Vigiladas por el Usuario',
        status: 'ok',
        detail: 'No hay carpetas seleccionadas todavía. Agrega una carpeta para vigilar nuevos ejecutables.',
        checkedAt: new Date().toISOString(),
      },
      candidates: [],
      snapshot: prevWatchedSnapshot,
    };
  }

  const nextSnapshot = {};
  const candidates = [];
  const checkedAt = new Date().toISOString();
  const hasPrevious = prevWatchedSnapshot && Object.keys(prevWatchedSnapshot).length > 0;
  let inaccessibleCount = 0;

  for (const folderPath of folders) {
    try {
      const entries = await fs.promises.readdir(folderPath, { withFileTypes: true });
      const fileMap = {};
      for (const entry of entries.slice(0, 250)) {
        if (!entry.isFile()) continue;
        const fullPath = path.join(folderPath, entry.name);
        try {
          const stat = await fs.promises.stat(fullPath);
          fileMap[entry.name] = stat.mtimeMs;
          const prevFolderMap = prevWatchedSnapshot[folderPath];
          if (hasPrevious && prevFolderMap && !(entry.name in prevFolderMap)) {
            const ext = path.extname(entry.name).toLowerCase();
            if (SUSPICIOUS_EXECUTABLE_EXTS.has(ext)) {
              const digest = crypto
                .createHash('sha1')
                .update(fullPath)
                .digest('hex')
                .slice(0, 12);
              candidates.push({
                fingerprint: `folder-exec-${digest}`,
                eventName: `Nuevo ejecutable o script detectado: ${entry.name}`,
                timestamp: checkedAt,
                priority: 'ALTA',
                source: 'watched_folders',
                sourceLabel: 'Carpetas Vigiladas',
                description: `Se detectó el archivo "${entry.name}" (${ext}) en "${folderPath}" desde la comprobación anterior.`,
                attentionReason: 'Los archivos ejecutables o scripts recién aparecidos pueden iniciar código no deseado si no los descargaste intencionadamente.',
                recommendation: 'Verifica la procedencia del archivo antes de abrirlo y analízalo con Microsoft Defender o ShieldGuard AI.',
              });
            }
          }
        } catch {
          // Skip locked file
        }
      }
      nextSnapshot[folderPath] = fileMap;
    } catch {
      inaccessibleCount += 1;
    }
  }

  return {
    outcome: {
      source: 'watched_folders',
      label: 'Carpetas Vigiladas por el Usuario',
      status: candidates.length > 0 ? 'alert' : inaccessibleCount === folders.length ? 'unavailable' : 'ok',
      detail:
        inaccessibleCount === folders.length
          ? 'No se pudo leer ninguna de las carpetas seleccionadas.'
          : `${folders.length - inaccessibleCount} carpeta(s) inspeccionadas periódicamente.`,
      checkedAt,
    },
    candidates,
    snapshot: nextSnapshot,
  };
}

async function runSmartAlarmSweep(prevState = {}, options = {}) {
  const checkedAt = new Date().toISOString();
  const enabledSources = options.enabledSources || {};
  const isEnabled = (key) => enabledSources[key] !== false;
  const outcomes = [];
  const candidates = [];
  const nextStateSnapshot = {
    activeSensors: Array.isArray(prevState.activeSensors) ? prevState.activeSensors : [],
    startupKeys: Array.isArray(prevState.startupKeys) ? prevState.startupKeys : null,
    watchedFiles: prevState.watchedFiles || {},
  };

  if (process.platform !== 'win32') {
    outcomes.push({
      source: 'system_health',
      label: 'Monitor Windows 10/11',
      status: 'unavailable',
      detail: `Plataforma actual (${process.platform}) no es Windows.`,
      checkedAt,
    });
    return {
      checkedAt,
      environment: 'windows_electron',
      monitoringModeLabel: 'Comprobación periódica automática en Windows (sin intercepción kernel)',
      nextStateSnapshot,
      outcomes,
      candidates,
    };
  }

  const psSweepScript = `
$res = @{}
try {
  $mp = Get-MpComputerStatus -ErrorAction Stop
  $res.defender = @{ ok = $true; av = [bool]$mp.AntivirusEnabled; rtp = [bool]$mp.RealTimeProtectionEnabled; sigAge = [int]$mp.AntivirusSignatureAge }
} catch { $res.defender = @{ ok = $false } }

try {
  $fw = Get-NetFirewallProfile -ErrorAction Stop | ForEach-Object { @{ Name = $_.Name; Enabled = [bool]$_.Enabled } }
  $res.firewall = @{ ok = $true; profiles = $fw }
} catch { $res.firewall = @{ ok = $false } }

try {
  $ev = Get-WinEvent -FilterHashtable @{ LogName = 'System'; Level = 1,2; StartTime = (Get-Date).AddMinutes(-15) } -MaxEvents 4 -ErrorAction Stop | ForEach-Object {
    @{ Id = $_.Id; Provider = $_.ProviderName; Time = $_.TimeCreated.ToString('o'); Msg = ($_.Message -replace '\\s+',' ').Substring(0, [Math]::Min(180, ($_.Message -replace '\\s+',' ').Length)) }
  }
  $res.systemEvents = @{ ok = $true; items = $ev }
} catch { $res.systemEvents = @{ ok = $false; err = $_.Exception.Message } }

$activeSensors = @()
foreach ($sensor in @('webcam','microphone')) {
  $base = "HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore\\$sensor"
  if (Test-Path $base) {
    Get-ChildItem -Path $base -ErrorAction SilentlyContinue | ForEach-Object {
      $targets = if ($_.PSChildName -eq 'NonPackaged') { Get-ChildItem -Path $_.PSPath -ErrorAction SilentlyContinue } else { @($_) }
      foreach ($t in $targets) {
        $p = Get-ItemProperty -Path $t.PSPath -ErrorAction SilentlyContinue
        $st = [double]($p.LastUsedTimeStart)
        $sp = [double]($p.LastUsedTimeStop)
        if ($st -gt 0 -and ($sp -eq 0 -or $st -gt $sp)) {
          $activeSensors += "$sensor::$($t.PSChildName)"
        }
      }
    }
  }
}
$res.activeSensors = $activeSensors

$startupKeys = @()
foreach ($rk in @('HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run','HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run')) {
  if (Test-Path $rk) {
    $props = Get-Item -Path $rk -ErrorAction SilentlyContinue
    if ($props) {
      foreach ($name in $props.GetValueNames()) {
        if ($name) { $startupKeys += "$rk::$name" }
      }
    }
  }
}
$res.startupKeys = $startupKeys
$res | ConvertTo-Json -Depth 5 -Compress
`;

  const psRes = await runPowerShellJson(psSweepScript, 9000);
  const data = psRes.ok && psRes.data && typeof psRes.data === 'object' ? psRes.data : null;

  if (isEnabled('defender')) {
    if (!data || !data.defender?.ok) {
      outcomes.push({
        source: 'defender',
        label: 'Microsoft Defender Antivirus',
        status: 'unavailable',
        detail: 'No se pudo leer Get-MpComputerStatus en este sistema.',
        checkedAt,
      });
    } else if (!data.defender.av || !data.defender.rtp) {
      outcomes.push({
        source: 'defender',
        label: 'Microsoft Defender Antivirus',
        status: 'alert',
        detail: 'Protección en tiempo real o antivirus reportado como inactivo.',
        checkedAt,
      });
      candidates.push({
        fingerprint: 'defender-protection-off',
        eventName: 'Protección en tiempo real de Microsoft Defender desactivada',
        timestamp: checkedAt,
        priority: 'CRÍTICA',
        source: 'defender',
        sourceLabel: 'Microsoft Defender',
        description: `AntivirusEnabled=${data.defender.av}, RealTimeProtectionEnabled=${data.defender.rtp}.`,
        attentionReason: 'Sin protección activa en tiempo real, Windows no inspecciona descargas ni ejecutables nuevos.',
        recommendation: 'Abre Seguridad de Windows y reactiva la Protección en tiempo real inmediatamente.',
      });
    } else if (Number(data.defender.sigAge) > 7) {
      outcomes.push({
        source: 'defender',
        label: 'Microsoft Defender Antivirus',
        status: 'alert',
        detail: `Firmas antivirus con ${data.defender.sigAge} días de antigüedad.`,
        checkedAt,
      });
      candidates.push({
        fingerprint: 'defender-signatures-stale',
        eventName: 'Definiciones de Microsoft Defender desactualizadas',
        timestamp: checkedAt,
        priority: 'MEDIA',
        source: 'defender',
        sourceLabel: 'Microsoft Defender',
        description: `Antigüedad de firmas reportada: ${data.defender.sigAge} días.`,
        attentionReason: 'Las firmas antiguas reducen la detección ante amenazas recientes.',
        recommendation: 'Ejecuta Buscar actualizaciones en Seguridad de Windows -> Protección contra virus y amenazas.',
      });
    } else {
      outcomes.push({
        source: 'defender',
        label: 'Microsoft Defender Antivirus',
        status: 'ok',
        detail: `Activo y al día (antigüedad firmas: ${data.defender.sigAge}d).`,
        checkedAt,
      });
    }
  }

  if (isEnabled('firewall')) {
    const profiles = Array.isArray(data?.firewall?.profiles) ? data.firewall.profiles : [];
    if (!data || !data.firewall?.ok || profiles.length === 0) {
      outcomes.push({
        source: 'firewall',
        label: 'Firewall de Windows',
        status: 'unavailable',
        detail: 'No se pudieron consultar los perfiles de Firewall.',
        checkedAt,
      });
    } else {
      const disabledProfiles = profiles.filter((p) => !p.Enabled);
      if (disabledProfiles.length > 0) {
        const names = disabledProfiles.map((p) => p.Name).join(', ');
        outcomes.push({
          source: 'firewall',
          label: 'Firewall de Windows',
          status: 'alert',
          detail: `Perfil(es) desactivado(s): ${names}.`,
          checkedAt,
        });
        candidates.push({
          fingerprint: `firewall-disabled-${names.toLowerCase()}`,
          eventName: `Firewall de Windows desactivado (${names})`,
          timestamp: checkedAt,
          priority: 'ALTA',
          source: 'firewall',
          sourceLabel: 'Firewall de Windows',
          description: `Se detectó desactivado el perfil de firewall: ${names}.`,
          attentionReason: 'Un perfil de firewall apagado expone puertos locales en redes públicas o privadas.',
          recommendation: 'Abre Seguridad de Windows -> Firewall y protección de red para reactivar todos los perfiles.',
        });
      } else {
        outcomes.push({
          source: 'firewall',
          label: 'Firewall de Windows',
          status: 'ok',
          detail: 'Perfiles Domain, Private y Public activos.',
          checkedAt,
        });
      }
    }
  }

  if (isEnabled('event_log')) {
    if (!data || !data.systemEvents?.ok) {
      outcomes.push({
        source: 'event_log',
        label: 'Registro de Eventos de Windows',
        status: 'unavailable',
        detail: 'Sin acceso al Visor de Eventos o sin eventos críticos recientes.',
        checkedAt,
      });
    } else {
      const evItems = Array.isArray(data.systemEvents.items)
        ? data.systemEvents.items
        : data.systemEvents.items
          ? [data.systemEvents.items]
          : [];
      outcomes.push({
        source: 'event_log',
        label: 'Registro de Eventos de Windows',
        status: evItems.length > 0 ? 'alert' : 'ok',
        detail:
          evItems.length > 0
            ? `${evItems.length} evento(s) crítico/error reciente(s) en System.`
            : 'Sin eventos críticos en los últimos 15 minutos.',
        checkedAt,
      });
      for (const ev of evItems.slice(0, 2)) {
        candidates.push({
          fingerprint: `winevent-system-${ev.Id}-${String(ev.Provider || '').slice(0, 32)}`,
          eventName: `Evento crítico de sistema Windows (ID ${ev.Id})`,
          timestamp: ev.Time || checkedAt,
          priority: 'MEDIA',
          source: 'event_log',
          sourceLabel: `Visor de Eventos · ${ev.Provider || 'System'}`,
          description: ev.Msg || 'Evento de nivel Crítico/Error en el registro System de Windows.',
          attentionReason: 'Los errores repetidos del sistema pueden indicar fallos de controladores, servicios o bloqueos de seguridad.',
          recommendation: 'Inspecciona el evento en el Visor de Eventos de Windows si se repite.',
        });
      }
    }
  }

  if (isEnabled('privacy_access')) {
    const currentSensors = Array.isArray(data?.activeSensors) ? data.activeSensors : [];
    const prevSensors = new Set(Array.isArray(prevState.activeSensors) ? prevState.activeSensors : []);
    nextStateSnapshot.activeSensors = currentSensors;

    const newActive = currentSensors.filter((s) => !prevSensors.has(s));
    outcomes.push({
      source: 'privacy_access',
      label: 'Accesos a Cámara y Micrófono',
      status: newActive.length > 0 ? 'alert' : 'ok',
      detail:
        currentSensors.length > 0
          ? `${currentSensors.length} sesión(es) activa(s) detectada(s).`
          : 'Sin uso activo de cámara o micrófono en este instante.',
      checkedAt,
    });

    for (const rawSensorApp of newActive) {
      const [sensor, appRaw] = String(rawSensorApp).split('::');
      const appName = (appRaw || 'Aplicación').split('#').pop();
      const sensorLabel = sensor === 'webcam' ? 'cámara' : 'micrófono';
      candidates.push({
        fingerprint: `privacy-active-${sensor}-${appName}`,
        eventName: `Uso activo detectado de ${sensorLabel}: ${appName}`,
        timestamp: checkedAt,
        priority: 'ALTA',
        source: 'privacy_access',
        sourceLabel: 'Privacidad Windows (ConsentStore)',
        description: `El registro de Windows indica que "${appName}" abrió el acceso a ${sensorLabel}.`,
        attentionReason: 'El acceso inesperado a cámara o micrófono puede revelar actividad en segundo plano sin tu conocimiento.',
        recommendation: 'Confirma si estás usando esa aplicación; de lo contrario, revoca el permiso en Privacidad de Windows.',
      });
    }
  }

  if (isEnabled('startup_apps')) {
    const currentStartup = Array.isArray(data?.startupKeys) ? data.startupKeys : [];
    const prevStartup = Array.isArray(prevState.startupKeys) ? new Set(prevState.startupKeys) : null;
    nextStateSnapshot.startupKeys = currentStartup;

    const newlyAdded = prevStartup ? currentStartup.filter((k) => !prevStartup.has(k)) : [];
    outcomes.push({
      source: 'startup_apps',
      label: 'Aplicaciones de Inicio',
      status: newlyAdded.length > 0 ? 'alert' : 'ok',
      detail: `${currentStartup.length} entrada(s) verificada(s) en Run de Windows.`,
      checkedAt,
    });

    for (const added of newlyAdded) {
      const label = String(added).split('::').pop() || added;
      candidates.push({
        fingerprint: `startup-new-${label}`,
        eventName: `Nueva aplicación agregada al inicio: ${label}`,
        timestamp: checkedAt,
        priority: 'ALTA',
        source: 'startup_apps',
        sourceLabel: 'Registro Run de Windows',
        description: `Se detectó una nueva clave de inicio automático: ${added}.`,
        attentionReason: 'Software no deseado o persistencia maliciosa suele añadir entradas en la clave Run.',
        recommendation: 'Revisa Aplicaciones de inicio en el Administrador de tareas si no instalaste este programa.',
      });
    }
  }

  if (isEnabled('watched_folders')) {
    const folderScan = await scanWatchedFolders(options.watchedFolders, prevState.watchedFiles);
    outcomes.push(folderScan.outcome);
    candidates.push(...folderScan.candidates);
    nextStateSnapshot.watchedFiles = folderScan.snapshot;
  }

  return {
    checkedAt,
    environment: 'windows_electron',
    monitoringModeLabel: 'Comprobación periódica automática en Windows (sin intercepción kernel)',
    nextStateSnapshot,
    outcomes,
    candidates,
  };
}

function getAllowlistedWindowsSettingsUri(target) {
  if (typeof target !== 'string') return null;
  return WINDOWS_SETTINGS_ALLOWLIST[target] || null;
}

module.exports = {
  runGhostPrivacyAudit,
  runSmartAlarmSweep,
  getAllowlistedWindowsSettingsUri,
};
