import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Link2,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  analyzeUrlOrMessageHeuristic,
  extractHostnameFromInput,
  isDomainAllowlisted,
  normalizeSecurityAnalysis,
  type SecurityAnalysis,
} from '../utils/analysis';

interface UrlAnalyzerPanelProps {
  isElectron: boolean;
  allowlist: string[];
  onAddAllowlistDomain: (domain: string) => void;
  onRecordResult: (analysis: SecurityAnalysis, sourceLabel: string) => void;
  onError: (banner: { titulo: string; detalles: string[] }) => void;
  onRequireAuth?: (onAuthed: () => void, featureLabel: string) => void;
}

const SAMPLE_INPUTS = [
  {
    label: 'Phishing Bancario',
    text: 'http://banco-santander-verificacion.xyz/login?urgente=1 AVISO URGENTE: Verifica tu cuenta y codigo sms en 10 minutos o sera bloqueada.',
  },
  {
    label: 'Paquetería Falsa',
    text: 'Tu paquete retenido en aduana requiere confirmar tus datos y tarjeta en https://bit.ly/aduana-envio-02',
  },
  {
    label: 'Sitio Oficial',
    text: 'https://github.com/forgestudio/shieldguard-ai',
  },
];

export function UrlAnalyzerPanel({
  isElectron,
  allowlist,
  onAddAllowlistDomain,
  onRecordResult,
  onError,
  onRequireAuth,
}: UrlAnalyzerPanelProps) {
  const [content, setContent] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<{
    analysis: SecurityAnalysis;
    modeLabel: string;
    hostname: string | null;
  } | null>(null);

  const runLocalHeuristic = () => {
    const trimmed = content.trim();
    if (!trimmed) {
      onError({
        titulo: 'Ingresa una URL o mensaje para analizar',
        detalles: [
          'Pega un enlace web, correo electrónico o mensaje de WhatsApp/Telegram.',
          'Luego pulsa "Análisis Rápido (Local)" o "Análisis Profundo IA".',
          'También puedes cargar uno de los ejemplos de prueba.',
        ],
      });
      return;
    }

    const analysis = analyzeUrlOrMessageHeuristic(trimmed, allowlist);
    const hostname = extractHostnameFromInput(trimmed);
    setResult({
      analysis,
      modeLabel: 'Motor Heurístico Local',
      hostname,
    });
    onRecordResult(analysis, hostname ? `URL/Texto (${hostname})` : 'Analizador Local');
  };

  const executeDeepAnalysis = async (trimmed: string) => {
    setIsAnalyzing(true);
    const hostname = extractHostnameFromInput(trimmed);

    // If explicitly allowlisted by user, return trusted verification immediately without wasting quota
    if (hostname && isDomainAllowlisted(hostname, allowlist)) {
      const safeResult = analyzeUrlOrMessageHeuristic(trimmed, allowlist);
      setResult({
        analysis: safeResult,
        modeLabel: 'Lista Segura Local',
        hostname,
      });
      onRecordResult(safeResult, `Lista Segura (${hostname})`);
      setIsAnalyzing(false);
      return;
    }

    try {
      let raw: unknown;
      if (isElectron && window.shieldGuardElectron) {
        raw = await window.shieldGuardElectron.analyzeDesktopText({ content: trimmed });
      } else {
        const res = await fetch('/api/analyze-text', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: trimmed }),
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          // Provide immediate local heuristic backup so user still gets protection
          const fallback = analyzeUrlOrMessageHeuristic(trimmed, allowlist);
          setResult({
            analysis: fallback,
            modeLabel: 'Respaldo Heurístico Local',
            hostname,
          });
          onRecordResult(fallback, hostname ? `Respaldo Local (${hostname})` : 'Analizador Local');
          onError({
            titulo: payload.titulo || 'Motor en la nube no disponible; se aplicó análisis local',
            detalles: Array.isArray(payload.detalles)
              ? payload.detalles
              : ['Se ejecutó el análisis heurístico local automáticamente.'],
          });
          return;
        }
        raw = payload;
      }

      const normalized = normalizeSecurityAnalysis(raw);
      setResult({
        analysis: normalized,
        modeLabel: 'Análisis Profundo IA',
        hostname,
      });
      onRecordResult(normalized, hostname ? `IA Texto (${hostname})` : 'Analizador IA');
    } catch {
      const fallback = analyzeUrlOrMessageHeuristic(trimmed, allowlist);
      setResult({
        analysis: fallback,
        modeLabel: 'Respaldo Heurístico Local',
        hostname,
      });
      onRecordResult(fallback, hostname ? `Respaldo Local (${hostname})` : 'Analizador Local');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const runDeepAnalysis = () => {
    const trimmed = content.trim();
    if (!trimmed) {
      onError({
        titulo: 'Ingresa una URL o mensaje para analizar',
        detalles: [
          'Pega un enlace web, correo electrónico o mensaje sospechoso.',
          'ShieldGuard AI evaluará dominio, suplantación e ingeniería social.',
          'Puedes usar cualquiera de los botones de ejemplo.',
        ],
      });
      return;
    }

    if (onRequireAuth) {
      onRequireAuth(() => {
        void executeDeepAnalysis(trimmed);
      }, 'Análisis Profundo IA');
      return;
    }

    void executeDeepAnalysis(trimmed);
  };

  const canAddHostname =
    result?.hostname && !isDomainAllowlisted(result.hostname, allowlist);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
      <section className="rounded-2xl border border-sky-400/20 bg-[#0A1428]/75 p-6 backdrop-blur-xl shadow-[0_12px_36px_-18px_rgba(14,165,233,0.4)] lg:col-span-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-white">
              Analizador Rápido de URL y Mensajes
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-300/90">
              Pega enlaces sospechosos, mensajes de WhatsApp, Telegram, SMS o correos antes de hacer clic.
            </p>
          </div>
          <Link2 className="h-5 w-5 text-sky-400 shrink-0" />
        </div>

        <div className="mt-5">
          <label htmlFor="url-text-input" className="block text-xs font-medium text-slate-300">
            Enlace, dominio o texto recibido
          </label>
          <textarea
            id="url-text-input"
            rows={5}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Ejemplo: https://mi-banco-alerta.xyz/verificar o pega aquí un mensaje completo..."
            className="mt-2 w-full rounded-xl border border-sky-400/20 bg-[#050C1B]/90 p-3.5 font-mono text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400">Probar ejemplos:</span>
          {SAMPLE_INPUTS.map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => setContent(sample.text)}
              className="rounded-lg border border-sky-400/25 bg-[#0E1B33]/80 px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:border-sky-400/50 hover:bg-[#132544]"
            >
              {sample.label}
            </button>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-sky-400/15 pt-5">
          <button
            type="button"
            onClick={runLocalHeuristic}
            disabled={isAnalyzing}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 px-4 py-2.5 text-sm font-bold text-slate-950 shadow-[0_0_20px_-4px_rgba(34,211,238,0.6)] transition-all hover:brightness-110 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Search className="h-4 w-4" />
            <span>Análisis Rápido (Local)</span>
          </button>

          <button
            type="button"
            onClick={() => void runDeepAnalysis()}
            disabled={isAnalyzing}
            className="inline-flex items-center gap-2 rounded-xl border border-sky-400/25 bg-[#0E1B33]/80 px-4 py-2.5 text-sm font-medium text-slate-100 transition-colors hover:border-sky-400/50 hover:bg-[#132544] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-4 w-4 text-sky-400" />
            <span>{isAnalyzing ? 'Analizando con IA...' : 'Análisis Profundo IA'}</span>
          </button>
        </div>
      </section>

      <aside className="rounded-2xl border border-sky-400/20 bg-[#0A1428]/75 p-6 backdrop-blur-xl shadow-[0_12px_36px_-18px_rgba(14,165,233,0.4)] lg:col-span-5">
        <h2 className="text-sm font-semibold text-slate-100">Resultado del Análisis</h2>

        {result ? (
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs">
              <span
                className={`inline-flex items-center gap-1.5 font-semibold ${
                  result.analysis.nivel_riesgo === 'PELIGRO'
                    ? 'text-red-400'
                    : result.analysis.nivel_riesgo === 'SOSPECHOSO'
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                }`}
              >
                {result.analysis.nivel_riesgo === 'SEGURO' ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : result.analysis.nivel_riesgo === 'SOSPECHOSO' ? (
                  <AlertTriangle className="h-4 w-4" />
                ) : (
                  <ShieldAlert className="h-4 w-4" />
                )}
                {result.analysis.nivel_riesgo}
              </span>
              <span className="font-mono tabular-nums text-slate-400">
                {result.analysis.confianza}% · {result.modeLabel}
              </span>
            </div>

            <p className="mt-2.5 text-base font-semibold text-slate-100">
              {result.analysis.titulo}
            </p>

            {result.hostname && (
              <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#090D16] px-3 py-2">
                <span className="truncate font-mono text-xs text-slate-300">
                  Dominio: {result.hostname}
                </span>
                {canAddHostname && (
                  <button
                    type="button"
                    onClick={() => onAddAllowlistDomain(result.hostname!)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300 whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Confiar</span>
                  </button>
                )}
              </div>
            )}

            <ul className="mt-4 divide-y divide-slate-800 border-t border-slate-800">
              {result.analysis.detalles.map((d, idx) => (
                <li key={idx} className="py-2.5 text-xs leading-relaxed text-slate-300">
                  {d}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="mt-4 space-y-3 border-t border-slate-800 pt-4 text-xs leading-relaxed text-slate-400">
            <p>
              El inspector local detecta al instante dominios de alto riesgo, direcciones IP sin nombre, punycode homógrafo, acortadores ocultos y frases típicas de estafa.
            </p>
            <p>
              Si necesitas verificar un texto complejo, pulsa <strong className="text-slate-200">Análisis Profundo IA</strong> para evaluarlo contextualmente.
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}
