<div align="center">
  <img src="./public/icon.png" alt="ShieldGuard AI" width="128" />
  <h1>ShieldGuard AI</h1>
  <p><strong>Escudo Anti-Estafas y Phishing en Tiempo Real para Windows 10 y Windows 11</strong></p>
  <p><em>Developed by Forge Studio</em></p>
</div>

---

## Características Principales / Key Features

- **Escudo Automático Inteligente (20s):** Supervisa en segundo plano cuando tienes abierto un navegador (Chrome, Edge, Brave, Firefox, Opera) o app de mensajería (WhatsApp, Telegram, Discord).
- **Captura Nativa de Escritorio (`desktopCapturer`):** Inspección instantánea de pantalla en Windows 10/11 con atajo global `Ctrl + Shift + S`, pegado rápido `Ctrl + V` o carga de capturas.
- **Analizador Rápido de URL y Mensajes:** Motor heurístico local instantáneo (typosquatting, TLDs de riesgo, IP directa, punycode `xn--`, acortadores, ingeniería social) + análisis contextual profundo con IA.
- **ShieldBot AI:** Asistente conversacional integrado de ciberseguridad con guía de respuesta rápida si hiciste clic en un enlace malicioso.
- **Lista Segura de Dominios & Historial Exportable:** Permite agregar dominios confiables y exportar reportes en **CSV** o **JSON**.
- **Buzón de Sugerencias:** Formulario validado y tablero de votación de mejoras para futuras versiones.
- **Launcher y Bandeja de Windows:** Bloqueo de instancia única, inicio opcional con Windows, icono oficial multi-resolución y minimizado discreto junto al reloj del sistema.

---

## Instalación y Desarrollo / Development

### Requisitos
- **Node.js 20+** (recomendado Node.js 22 LTS)
- **Windows 10 / 11** para compilar o ejecutar el launcher e instalador `.exe`

### 1. Instalar dependencias
```bash
npm install
```

### 2. Configurar variables de entorno (solo modo Web / servidor local)
```bash
cp .env.example .env
# Agrega tu GEMINI_API_KEY en .env
```

### 3. Ejecutar en desarrollo Web + API
```bash
npm run dev
```

### 4. Ejecutar pruebas unitarias y verificación TypeScript
```bash
npm run lint
npm test
```

---

## Compilar Launcher e Instalador Windows (`ShieldGuardAI.exe`)

1. Compila la aplicación web e instalador NSIS para Windows x64:
```bash
npm run electron:build
```
2. El instalador final se genera en:
```text
release/ShieldGuardAI.exe
```

> En el primer arranque de la versión de escritorio `.exe`, puedes configurar tu API Key de Google AI Studio en la pestaña **Ajustes** (se guarda localmente en `%APPDATA%\ShieldGuardAI\config.json`).

---

## Publicación Automática en GitHub Releases

Este repositorio incluye el flujo `.github/workflows/build-electron-release.yml`.  
Para generar un Release automático en GitHub con `ShieldGuardAI.exe` adjunto:

```bash
git add .
git commit -m "chore: release ShieldGuard AI v1.0.0"
git tag v1.0.0
git push origin main --tags
```

---

<div align="center">
  © 2026 Forge Studio · ShieldGuard AI · Protección Antiphishing para Windows
</div>
