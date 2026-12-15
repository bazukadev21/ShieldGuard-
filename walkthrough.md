# Security Summary

**Reviewed Files**: 14
**Issues Resolved**: 6

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| BrowserWindow Sandbox | `electron/main.cjs` | 174 | Electron `BrowserWindow` ran with `contextIsolation: true` and `nodeIntegration: false`, but did not explicitly enable Chromium OS `sandbox: true`. | Medium | Fixed | Enabled `sandbox: true` on `webPreferences` alongside `contextIsolation: true` and `nodeIntegration: false`. |
| Unrestricted External URL Schemes | `electron/main.cjs` | 78 | `setWindowOpenHandler`, `will-navigate`, and `shieldguard:open-external` checked URL strings with prefix/string heuristics rather than strict `URL` protocol parsing. | High | Fixed | Added `isSafeExternalHttpUrl()` parsing with `new URL()` allowing strictly `http:` / `https:` links up to 2048 characters, rejecting `javascript:`, `file:`, `ms-msdt:`, or malformed schemes. |
| Permission & Capture Origin Checks | `electron/main.cjs` | 200 | Media and display-capture permission handlers returned `true` without verifying that the requesting frame originated from the trusted renderer origin. | Medium | Fixed | Added `isTrustedRendererOrigin()` validation inside `setDisplayMediaRequestHandler`, `setPermissionCheckHandler`, and `setPermissionRequestHandler`. |
| Desktop Config & IPC Validation | `electron/main.cjs` | 97 | IPC `shieldguard:save-config` and `shieldguard:analyze-image` accepted arbitrary objects/strings and saved `%APPDATA%\ShieldGuardAI\config.json` with default permissions. | Medium | Fixed | Validated object shape, enforced strict MIME allowlist (`image/png`, `image/jpeg`, `image/webp`) and base64 length limits (`<= 14_000_000`), truncated keys, and wrote config with restrictive `0o600` file permissions. |
| API Server Image & Header Hardening | `server.ts` | 93 | Express exposed default `X-Powered-By` headers and processed `/api/analyze` image payloads without MIME/header safeguards. | Low | Fixed | Disabled `x-powered-by`, added `X-Content-Type-Options: nosniff` and `Referrer-Policy: strict-origin-when-cross-origin`, and validated image MIME types and payload sizes before Gemini requests. |
| Dev Dependency Audit | `package.json` | 1 | `bun audit` reported 25 transitive advisories (`tar`, `glob`, `minimatch`) solely inside dev-only `electron-builder > dmg-builder`. | Low | Needs Follow-Up | Confirmed **0** vulnerabilities across all production runtime dependencies (`react`, `express`, `@google/genai`, `motion`, `lucide-react`); `dmg-builder` is unused on Windows x64 targets and isolated to dev packaging tooling. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `server.ts` | `GEMINI_API_KEY` is read exclusively from server `process.env` and never bundled into client assets or exposed in browser network responses. |
| Preload Context Bridge | `electron/preload.cjs` | Exposes only explicit, narrow `shieldGuardElectron` methods via `contextBridge.exposeInMainWorld` without leaking raw `ipcRenderer`. |
| Link Handling & OAuth Popups | `electron/main.cjs` & `src/App.tsx` | Arbitrary external URLs (including `https://x.com/forgestudioAI1`) open in the system browser only after strict `http:`/`https:` `URL` validation; child popups are permitted solely for trusted Firebase Auth/Microsoft/GitHub OAuth origins with `sandbox: true` and `contextIsolation: true`. |
| Authentication & Firestore Rules | `src/utils/firebase.ts` & `firestore.rules` | Real Firebase Authentication (Email/Password + Email Verification, Password Reset, Microsoft, GitHub) paired with ESLint-verified owner-isolated Firestore Security Rules enforcing `email_verified == true` and strict schema key checks. |

## PoC Verification

### Unvalidated External URL Scheme Execution in Electron IPC
#### Summary
| Field | Value |
|---|---|
| Issue Type | Improper URL Scheme Validation |
| Impact | High |
| Affected File | `electron/main.cjs:78-88` & `350-356` |
| Test Scenario | Calling `window.shieldGuardElectron.openExternalUrl('file:///C:/Windows/System32/calc.exe')` or `javascript:alert(1)` from renderer context. |

#### How It Was Fixed
Replaced loose prefix checks with strict `new URL(rawUrl)` parsing inside `isSafeExternalHttpUrl()`, returning `true` only when `parsed.protocol === 'https:' || parsed.protocol === 'http:'` and length `<= 2048`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Test payload arrives at `ipcMain.handle('shieldguard:open-external')` (`electron/main.cjs:350`) | Enters IPC handler |
| 2 | Handler calls `isSafeExternalHttpUrl(url)` (`electron/main.cjs:78-88`) | `new URL(...)` detects non-HTTP(S) scheme (`file:` / `javascript:`) |
| 3 | `isSafeExternalHttpUrl` returns `false`; `shell.openExternal` is skipped (`electron/main.cjs:355`) | **Handled Safely** |

#### Conclusion
**Fix Verified** - Only well-formed `http:` and `https:` URLs can reach `shell.openExternal` from the renderer process.

### Oversized or Non-Image Payload in `/api/analyze` and Desktop IPC
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Payload Type & Size Guard |
| Impact | Medium |
| Affected File | `server.ts:142-158` & `electron/main.cjs:404-415` |
| Test Scenario | Submitting `{ imageBase64: '<20MB payload>', mimeType: 'text/html' }` to `POST /api/analyze`. |

#### How It Was Fixed
Normalized MIME types against `Set(['image/png', 'image/jpeg', 'image/webp'])` and enforced a strict base64 length limit (`<= 14_000_000`) prior to forwarding bytes to `@google/genai`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Oversized payload arrives at `app.post('/api/analyze')` (`server.ts:129`) | Parsed JSON checked |
| 2 | Base64 prefix stripped and length checked at `server.ts:142-143` | Exceeds `14_000_000` bound |
| 3 | Server responds with HTTP `413` JSON error without calling Gemini API (`server.ts:144-152`) | **Handled Safely** |

#### Conclusion
**Fix Verified** - Oversized payloads and unsupported MIME types are rejected or constrained before reaching the AI SDK.
