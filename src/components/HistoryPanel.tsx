import { useMemo, useState } from 'react';
import { Download, Search, Trash2 } from 'lucide-react';
import {
  exportHistoryToCsv,
  filterScanHistory,
  summarizeRiskCounts,
  type RiskLevel,
  type ScanHistoryItem,
} from '../utils/analysis';

interface HistoryPanelProps {
  history: ScanHistoryItem[];
  onSelectEntry: (item: ScanHistoryItem) => void;
  onClearHistory: () => void;
  onRunVerificationSample: () => void;
  isScanning: boolean;
}

export function HistoryPanel({
  history,
  onSelectEntry,
  onClearHistory,
  onRunVerificationSample,
  isScanning,
}: HistoryPanelProps) {
  const [filter, setFilter] = useState<'ALL' | RiskLevel>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const counts = useMemo(() => summarizeRiskCounts(history), [history]);
  const filteredHistory = useMemo(
    () => filterScanHistory(history, filter, searchQuery),
    [history, filter, searchQuery],
  );

  const downloadFile = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const csv = exportHistoryToCsv(filteredHistory);
    downloadFile(csv, `shieldguard-reporte-${Date.now()}.csv`, 'text/csv;charset=utf-8;');
  };

  const handleExportJson = () => {
    const clean = filteredHistory.map(({ previewThumb: _thumb, ...rest }) => rest);
    downloadFile(
      JSON.stringify(clean, null, 2),
      `shieldguard-reporte-${Date.now()}.json`,
      'application/json;charset=utf-8;',
    );
  };

  return (
    <section className="rounded-2xl border border-sky-400/20 bg-[#0A1428]/75 p-6 backdrop-blur-xl shadow-[0_12px_36px_-18px_rgba(14,165,233,0.4)]">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white">
            Historial de Inspecciones y Reportes
          </h2>
          <p className="mt-1 font-mono text-xs tabular-nums text-slate-300/80">
            {counts.TOTAL} análisis · {counts.PELIGRO} peligro · {counts.SOSPECHOSO} sospechosos · {counts.SEGURO} seguros
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {history.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/25 bg-[#0E1B33]/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-sky-400/50 hover:bg-[#132544]"
              >
                <Download className="h-3.5 w-3.5 text-sky-400" />
                <span>CSV</span>
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/25 bg-[#0E1B33]/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-sky-400/50 hover:bg-[#132544]"
              >
                <Download className="h-3.5 w-3.5 text-sky-400" />
                <span>JSON</span>
              </button>
              <button
                type="button"
                onClick={onClearHistory}
                aria-label="Limpiar historial"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Limpiar</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-sky-400/15 pt-5">
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-sky-400/20 bg-[#050C1B]/90 p-1">
          {(
            [
              ['ALL', 'Todos'],
              ['PELIGRO', 'Peligro'],
              ['SOSPECHOSO', 'Sospechoso'],
              ['SEGURO', 'Seguro'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === key
                  ? 'bg-sky-500/25 text-white border border-sky-400/35'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar título, origen o detalle..."
            aria-label="Buscar en el historial"
            className="w-full rounded-xl border border-sky-400/20 bg-[#050C1B]/90 py-2 pl-9 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>
      </div>

      {filteredHistory.length === 0 ? (
        <div className="mt-6 border-t border-slate-800 py-12 text-center">
          <p className="text-sm font-medium text-slate-300">
            {history.length === 0
              ? 'Todavía no hay análisis registrados'
              : 'No hay resultados para este filtro o búsqueda'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Ejecuta un análisis de pantalla, pega una captura con Ctrl + V o prueba un caso de ejemplo.
          </p>
          {history.length === 0 && (
            <button
              type="button"
              onClick={onRunVerificationSample}
              disabled={isScanning}
              className="mt-4 rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              Ejecutar Primer Análisis de Verificación
            </button>
          )}
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto border-t border-slate-800">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400">
                <th className="py-3 pr-4 font-medium">Hora</th>
                <th className="py-3 pr-4 font-medium">Veredicto</th>
                <th className="py-3 pr-4 font-medium">Resultado</th>
                <th className="py-3 text-right font-medium">Confianza</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredHistory.map((item) => {
                const colorClass =
                  item.nivel_riesgo === 'PELIGRO'
                    ? 'text-red-400'
                    : item.nivel_riesgo === 'SOSPECHOSO'
                      ? 'text-amber-400'
                      : 'text-emerald-400';

                return (
                  <tr
                    key={item.id}
                    onClick={() => onSelectEntry(item)}
                    className="cursor-pointer transition-colors hover:bg-slate-800/40"
                  >
                    <td className="py-3 pr-4 font-mono text-xs tabular-nums text-slate-400 whitespace-nowrap">
                      {item.timestamp}
                    </td>
                    <td className={`py-3 pr-4 text-xs font-semibold whitespace-nowrap ${colorClass}`}>
                      {item.nivel_riesgo}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="font-medium text-slate-200">{item.titulo}</div>
                      <div className="text-xs text-slate-500">{item.sourceLabel}</div>
                    </td>
                    <td className="py-3 text-right font-mono text-xs tabular-nums text-slate-300 whitespace-nowrap">
                      {item.confianza}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
