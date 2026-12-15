import { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert, X } from 'lucide-react';
import type { ScanHistoryItem } from '../utils/analysis';

interface RiskAlertModalProps {
  result: ScanHistoryItem | null;
  onClose: () => void;
}

const RISK_STYLES = {
  SEGURO: {
    label: 'SEGURO',
    border: 'border-emerald-500/50',
    topBar: 'bg-emerald-500',
    textAccent: 'text-emerald-400',
    buttonBg: 'bg-emerald-600 hover:bg-emerald-500',
    Icon: CheckCircle2,
  },
  SOSPECHOSO: {
    label: 'SOSPECHOSO',
    border: 'border-amber-500/50',
    topBar: 'bg-amber-500',
    textAccent: 'text-amber-400',
    buttonBg: 'bg-amber-600 hover:bg-amber-500',
    Icon: AlertTriangle,
  },
  PELIGRO: {
    label: 'PELIGRO',
    border: 'border-red-500/50',
    topBar: 'bg-red-500',
    textAccent: 'text-red-400',
    buttonBg: 'bg-red-600 hover:bg-red-500',
    Icon: ShieldAlert,
  },
};

export function RiskAlertModal({ result, onClose }: RiskAlertModalProps) {
  useEffect(() => {
    if (!result) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [result, onClose]);

  if (!result) return null;

  const theme = RISK_STYLES[result.nivel_riesgo];
  const StatusIcon = theme.Icon;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alert-modal-title"
    >
      <div
        className={`w-full max-w-lg overflow-hidden rounded-xl border ${theme.border} bg-[#111827] shadow-2xl`}
      >
        <div className={`h-1.5 w-full ${theme.topBar}`} />

        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <StatusIcon className={`h-6 w-6 shrink-0 ${theme.textAccent}`} />
              <span className={`text-sm font-semibold tracking-wide ${theme.textAccent}`}>
                {theme.label}
              </span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="font-mono text-xs tabular-nums text-slate-300">
                {result.confianza}% confianza
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar alerta"
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <h2
            id="alert-modal-title"
            className="mt-3 text-xl font-semibold text-slate-100 text-balance"
          >
            {result.titulo}
          </h2>

          <p className="mt-1 text-xs text-slate-400">
            Origen: {result.sourceLabel} · {result.timestamp}
          </p>

          <ul className="mt-5 divide-y divide-slate-800 border-y border-slate-800">
            {result.detalles.map((detail, idx) => (
              <li
                key={idx}
                className="py-3 text-sm leading-relaxed text-slate-200"
              >
                {detail}
              </li>
            ))}
          </ul>

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className={`rounded-lg px-5 py-2.5 text-sm font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${theme.buttonBg}`}
            >
              Entendido
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
