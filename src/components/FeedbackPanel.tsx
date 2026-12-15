import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Lightbulb,
  Send,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import {
  createFeedbackEntry,
  FEEDBACK_CATEGORIES,
  validateFeedbackDraft,
  type FeedbackItem,
} from '../utils/analysis';

interface FeedbackPanelProps {
  items: FeedbackItem[];
  onAddFeedback: (item: FeedbackItem) => void;
  onToggleVote: (id: string) => void;
  onDeleteFeedback: (id: string) => void;
}

export function FeedbackPanel({
  items,
  onAddFeedback,
  onToggleVote,
  onDeleteFeedback,
}: FeedbackPanelProps) {
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState<string>(FEEDBACK_CATEGORIES[0]);
  const [priority, setPriority] = useState<'Alta' | 'Media' | 'Baja'>('Media');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  const filteredItems = useMemo(() => {
    const base =
      categoryFilter === 'ALL'
        ? items
        : items.filter((item) => item.category === categoryFilter);
    return [...base].sort((a, b) => b.votes - a.votes);
  }, [items, categoryFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setConfirmation(null);

    const draft = { author, category, priority, title, description };
    const validation = validateFeedbackDraft(draft);
    if (!validation.valid) {
      setFormError(validation.error || 'Revisa los campos del formulario.');
      return;
    }

    setIsSubmitting(true);
    let createdItem = createFeedbackEntry(draft);

    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      if (res.ok) {
        const payload = await res.json();
        if (payload?.item) {
          createdItem = payload.item as FeedbackItem;
        }
      }
    } catch {
      // Keep local persistence in desktop/offline mode
    } finally {
      setIsSubmitting(false);
    }

    onAddFeedback(createdItem);
    setTitle('');
    setDescription('');
    setConfirmation(
      '¡Gracias! Tu sugerencia se guardó en el buzón de mejoras de ShieldGuard AI.',
    );
  };

  const handleCopyMarkdown = async () => {
    const md = `### Sugerencia para ShieldGuard AI\n- **Categoría:** ${category}\n- **Prioridad:** ${priority}\n- **Autor:** ${author.trim() || 'Anónimo'}\n- **Título:** ${title.trim() || '(Sin título)'}\n\n${description.trim()}`;
    try {
      await navigator.clipboard.writeText(md);
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
      {/* Left: Suggestion Submission Form */}
      <section className="relative overflow-hidden rounded-2xl border border-sky-400/25 bg-[#0A1428]/75 p-6 backdrop-blur-xl shadow-[0_14px_40px_-20px_rgba(14,165,233,0.4)] lg:col-span-5">
        <div className="h-px w-full bg-gradient-to-r from-transparent via-cyan-400/70 to-transparent -mt-6 mb-6" />

        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-100">
              Buzón de Mejoras y Sugerencias
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              ¿Qué función nueva, alerta o detalle quieres que agreguemos a ShieldGuard AI? Tu opinión guía próximas versiones.
            </p>
          </div>
          <Lightbulb className="h-5 w-5 shrink-0 text-amber-400" />
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-5 space-y-4">
          <div>
            <label htmlFor="fb-author" className="block text-xs font-medium text-slate-300">
              Tu nombre o alias (opcional)
            </label>
            <input
              id="fb-author"
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Ej: Carlos, Usuario Windows 11..."
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#090D16] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="fb-category" className="block text-xs font-medium text-slate-300">
                Categoría
              </label>
              <select
                id="fb-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#090D16] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
              >
                {FEEDBACK_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="fb-priority" className="block text-xs font-medium text-slate-300">
                Importancia
              </label>
              <select
                id="fb-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'Alta' | 'Media' | 'Baja')}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#090D16] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
              >
                <option value="Alta">Alta</option>
                <option value="Media">Media</option>
                <option value="Baja">Baja</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="fb-title" className="block text-xs font-medium text-slate-300">
              Título de la mejora *
            </label>
            <input
              id="fb-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej: Análisis automático al abrir archivos descargados"
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#090D16] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="fb-description" className="block text-xs font-medium text-slate-300">
              ¿Qué quieres que agreguemos o mejoremos? *
            </label>
            <textarea
              id="fb-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Cuéntanos cómo debería funcionar esta característica..."
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#090D16] p-3 text-xs leading-relaxed text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
            />
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-red-500/40 bg-[#1B1218] px-3 py-2 text-xs text-red-300"
            >
              {formError}
            </div>
          )}

          {confirmation && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/20 px-3 py-2.5 text-xs text-emerald-300"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{confirmation}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-950 shadow-[0_0_20px_-4px_rgba(34,211,238,0.6)] transition-all hover:brightness-110 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Send className="h-4 w-4" />
              <span>{isSubmitting ? 'Enviando...' : 'Enviar Sugerencia'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyMarkdown()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/25 bg-[#0E1B33]/80 px-3.5 py-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-sky-400/50 hover:bg-[#132544] whitespace-nowrap shrink-0"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{copiedNotice ? 'Copiado' : 'Copiar formato'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Right: Submitted Suggestions & Community Board */}
      <section className="rounded-2xl border border-sky-400/20 bg-[#0A1428]/75 p-6 backdrop-blur-xl shadow-[0_14px_40px_-20px_rgba(14,165,233,0.35)] lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Ideas Enviadas y Próximas Mejoras
            </h2>
            <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-400">
              {filteredItems.length} propuestas visibles · Vota las que más necesites
            </p>
          </div>

          <select
            aria-label="Filtrar sugerencias por categoría"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-700 bg-[#090D16] px-3 py-1.5 text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
          >
            <option value="ALL">Todas las categorías</option>
            {FEEDBACK_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <ul className="mt-5 space-y-3 border-t border-slate-800 pt-5">
          {filteredItems.length === 0 ? (
            <li className="py-8 text-center text-xs text-slate-500">
              No hay sugerencias en esta categoría todavía. ¡Envía la primera!
            </li>
          ) : (
            filteredItems.map((item) => (
              <li
                key={item.id}
                className="flex items-start justify-between gap-4 rounded-xl border border-slate-800/90 bg-[#0C1220] p-4 transition-colors hover:border-slate-700"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
                    <span className="text-sky-400">{item.category}</span>
                    <span className="text-slate-600">·</span>
                    <span
                      className={
                        item.status === 'Planeada'
                          ? 'text-emerald-400'
                          : item.status === 'En Revisión'
                            ? 'text-amber-400'
                            : 'text-slate-300'
                      }
                    >
                      {item.status}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="text-slate-500">Prioridad {item.priority}</span>
                  </div>

                  <h3 className="mt-1.5 text-sm font-semibold text-slate-100">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {item.description}
                  </p>
                  <p className="mt-2 text-[11px] text-slate-500">
                    Por {item.author} · {item.createdAt}
                  </p>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-2">
                  <button
                    type="button"
                    aria-pressed={item.votedByMe}
                    aria-label={`Votar por ${item.title}`}
                    onClick={() => onToggleVote(item.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold tabular-nums transition-colors ${
                      item.votedByMe
                        ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                        : 'border-slate-700 bg-[#111827] text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <ThumbsUp className="h-3.5 w-3.5" />
                    <span>{item.votes}</span>
                  </button>

                  {!item.isSeed && (
                    <button
                      type="button"
                      onClick={() => onDeleteFeedback(item.id)}
                      aria-label={`Eliminar sugerencia ${item.title}`}
                      className="rounded p-1 text-slate-500 transition-colors hover:bg-slate-800 hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </li>
            ))
          )}
        </ul>
      </section>
    </div>
  );
}
