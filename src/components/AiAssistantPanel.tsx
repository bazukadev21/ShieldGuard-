import { useEffect, useRef, useState } from 'react';
import { Bot, LifeBuoy, Send, ShieldCheck, Trash2 } from 'lucide-react';
import { buildChatHistoryPayload, type ChatMessage } from '../utils/analysis';
import { ShieldBotAvatar } from './ShieldBotAvatar';

interface AiAssistantPanelProps {
  isElectron: boolean;
  messages: ChatMessage[];
  onAppendMessage: (msg: ChatMessage) => void;
  onClearChat: () => void;
  onGoToAnalyzer: () => void;
}

const STARTER_PROMPTS = [
  'Me llegó un SMS diciendo que mi paquete está retenido y pide un pago, ¿es estafa?',
  'Hice clic en un enlace sospechoso por error, ¿qué pasos debo seguir ya mismo?',
  '¿Cómo identifico si una página bancaria o tienda online es falsa?',
  '¿Cómo protejo mi cuenta de WhatsApp y correo contra robos de código SMS?',
];

function renderInlineSpans(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-100">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[11px] text-sky-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function FormattedAssistantText({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={idx} className="h-1" />;
        }
        if (/^-{3,}$/.test(line)) {
          return <hr key={idx} className="my-2 border-slate-800" />;
        }
        if (line.startsWith('### ') || line.startsWith('## ')) {
          const clean = line.replace(/^#{2,3}\s+/, '');
          return (
            <p key={idx} className="pt-1 text-xs sm:text-sm font-semibold text-sky-300">
              {renderInlineSpans(clean)}
            </p>
          );
        }
        if (line.startsWith('* ') || line.startsWith('- ')) {
          const clean = line.slice(2);
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
              <span>{renderInlineSpans(clean)}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineSpans(line)}</p>;
      })}
    </div>
  );
}

export function AiAssistantPanel({
  isElectron,
  messages,
  onAppendMessage,
  onClearChat,
  onGoToAnalyzer,
}: AiAssistantPanelProps) {
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isSending]);

  const sendPrompt = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isSending) return;

    const nowTime = new Date().toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text: trimmed,
      timestamp: nowTime,
    };

    const historyPayload = buildChatHistoryPayload(messages, 10);
    onAppendMessage(userMsg);
    setDraft('');
    setIsSending(true);

    try {
      let replyText = '';

      if (isElectron && window.shieldGuardElectron) {
        const res = await window.shieldGuardElectron.chatWithAssistant({
          message: trimmed,
          history: historyPayload,
        });
        replyText = res?.reply || '';
      } else {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: trimmed,
            history: historyPayload,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          onAppendMessage({
            id: `e-${Date.now()}`,
            role: 'assistant',
            text: `${data.titulo || 'No pude responder ahora.'} ${data.message || 'Intenta nuevamente en unos segundos.'}`,
            timestamp: new Date().toLocaleTimeString('es-ES', {
              hour: '2-digit',
              minute: '2-digit',
            }),
            isError: true,
          });
          return;
        }
        replyText = String(data.reply || '').trim();
      }

      if (!replyText) {
        throw new Error('Respuesta vacía');
      }

      onAppendMessage({
        id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        text: replyText,
        timestamp: new Date().toLocaleTimeString('es-ES', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      onAppendMessage({
        id: `e-${Date.now()}`,
        role: 'assistant',
        text: msg.includes('API_KEY_MISSING')
          ? 'Para usar ShieldBot AI en la versión de escritorio (.exe), guarda tu clave en la pestaña Ajustes.'
          : 'Ocurrió un error de conexión al consultar a ShieldBot AI. Verifica tu acceso a Internet e inténtalo de nuevo.',
        timestamp: new Date().toLocaleTimeString('es-ES', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        isError: true,
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendPrompt(draft);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
      {/* Main Conversational AI Workspace */}
      <section className="relative overflow-hidden rounded-2xl border border-sky-400/25 bg-[#0A1428]/75 backdrop-blur-xl shadow-[0_14px_40px_-20px_rgba(14,165,233,0.45)] lg:col-span-8">
        <div className="h-px w-full bg-gradient-to-r from-transparent via-cyan-400/70 to-transparent" />

        {/* Assistant Header */}
        <div className="flex items-center justify-between gap-4 border-b border-sky-400/15 bg-[#071022]/80 px-6 py-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <ShieldBotAvatar size="sm" />
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold tracking-tight text-slate-100">
                ShieldBot AI · Asistente de Ciberseguridad
              </h1>
              <p className="truncate text-xs text-slate-400">
                Pregúntame sobre enlaces dudosos, mensajes o qué hacer ante una estafa.
              </p>
            </div>
          </div>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearChat}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-[#131C2E] px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-slate-100 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Limpiar chat</span>
            </button>
          )}
        </div>

        {/* Message Thread */}
        <div
          ref={scrollRef}
          className="min-h-[340px] max-h-[460px] space-y-4 overflow-y-auto px-6 py-5"
        >
          {messages.length === 0 ? (
            <div className="flex flex-col items-center py-4 text-center">
              <ShieldBotAvatar size="md" />
              <h2 className="mt-3 text-lg font-semibold text-slate-100">
                Hola, soy ShieldBot AI. ¿En qué puedo protegerte hoy?
              </h2>
              <p className="mt-1 max-w-lg text-xs leading-relaxed text-slate-400">
                Pega cualquier mensaje que te haya llegado por WhatsApp, correo o SMS, o elige una consulta rápida abajo para ayudarte paso a paso.
              </p>

              <div className="mt-6 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2 text-left">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendPrompt(prompt)}
                    className="rounded-xl border border-slate-800 bg-[#0B101B] p-3.5 text-xs leading-relaxed text-slate-300 transition-colors hover:border-sky-500/40 hover:bg-[#101829] hover:text-slate-100"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  data-testid="chat-message"
                  data-role={msg.role}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[86%] rounded-xl px-4 py-3 text-xs sm:text-sm leading-relaxed ${
                      isUser
                        ? 'border border-sky-500/35 bg-sky-500/15 text-slate-100'
                        : msg.isError
                          ? 'border border-red-500/40 bg-[#1B1218] text-red-300'
                          : 'border border-slate-800 bg-[#0B111D] text-slate-200'
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between gap-4 text-[11px] font-medium text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        {!isUser && <Bot className="h-3.5 w-3.5 text-sky-400" />}
                        <span>{isUser ? 'Tú' : 'ShieldBot AI'}</span>
                      </span>
                      <span className="font-mono tabular-nums">{msg.timestamp}</span>
                    </div>
                    {isUser || msg.isError ? (
                      <div className="whitespace-pre-wrap">{msg.text}</div>
                    ) : (
                      <FormattedAssistantText text={msg.text} />
                    )}
                  </div>
                </div>
              );
            })
          )}

          {isSending && (
            <div className="flex justify-start">
              <div className="rounded-xl border border-slate-800 bg-[#0B111D] px-4 py-3 text-xs text-sky-300">
                ShieldBot AI está analizando tu consulta...
              </div>
            </div>
          )}
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2.5 border-t border-sky-400/15 bg-[#071022]/80 px-6 py-4"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Escribe tu duda o pega un mensaje sospechoso..."
            aria-label="Escribe tu consulta para ShieldBot AI"
            disabled={isSending}
            className="flex-1 rounded-xl border border-sky-400/20 bg-[#050C1B]/90 px-3.5 py-2.5 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={isSending || !draft.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-950 shadow-[0_0_20px_-4px_rgba(34,211,238,0.6)] transition-all hover:brightness-110 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Send className="h-4 w-4" />
            <span>Enviar</span>
          </button>
        </form>
      </section>

      {/* Right Column: Emergency Guide & Capabilities */}
      <aside className="space-y-6 lg:col-span-4">
        <section className="relative overflow-hidden rounded-2xl border border-sky-400/20 bg-[#0A1428]/75 p-6 backdrop-blur-xl shadow-[0_12px_36px_-18px_rgba(14,165,233,0.35)]">
          <div className="flex items-center gap-2">
            <LifeBuoy className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-white">
              ¿Ya hiciste clic en un enlace?
            </h2>
          </div>
          <ol className="mt-4 space-y-3 border-t border-sky-400/15 pt-4 text-xs leading-relaxed text-slate-300">
            <li>
              <strong className="text-white">1. Cierra y desconecta:</strong> No ingreses más datos y cierra la pestaña sospechosa.
            </li>
            <li>
              <strong className="text-white">2. Cambia contraseñas:</strong> Actualiza tu clave de correo y banco desde otro navegador limpio y activa 2FA.
            </li>
            <li>
              <strong className="text-white">3. Bloquea tarjetas:</strong> Si diste datos bancarios, llama a tu banco de inmediato para congelar la tarjeta.
            </li>
          </ol>
        </section>

        <section className="rounded-2xl border border-sky-400/20 bg-[#0A1428]/75 p-6 backdrop-blur-xl shadow-[0_12px_36px_-18px_rgba(14,165,233,0.35)]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-white">
              Herramientas Complementarias
            </h2>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-300/90">
            Si tienes un enlace largo o quieres una evaluación estructurada inmediata, también puedes usar nuestro analizador técnico.
          </p>
          <button
            type="button"
            onClick={onGoToAnalyzer}
            className="mt-4 w-full rounded-xl border border-sky-400/25 bg-[#0E1B33]/80 px-3.5 py-2.5 text-xs font-medium text-slate-100 transition-colors hover:border-sky-400/50 hover:bg-[#132544]"
          >
            Abrir Analizador de URL / Texto
          </button>
        </section>
      </aside>
    </div>
  );
}
