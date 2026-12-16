import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BellRing,
  Bot,
  EyeOff,
  LifeBuoy,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  buildChatHistoryPayload,
  SHIELDBOT_MODES,
  type ChatMessage,
  type ShieldBotModeId,
} from '../utils/analysis';
import { ShieldBotAvatar } from './ShieldBotAvatar';

interface AiAssistantPanelProps {
  isElectron: boolean;
  messages: ChatMessage[];
  systemContextSummary?: string;
  pendingAlarmCount?: number;
  onAppendMessage: (msg: ChatMessage) => void;
  onClearChat: () => void;
  onGoToAnalyzer: () => void;
  onNavigateTab?: (tab: 'analysis' | 'ghost' | 'alerts' | 'forgestudio') => void;
}

const STARTER_PROMPTS: Array<{
  label: string;
  prompt: string;
  mode: ShieldBotModeId;
}> = [
  {
    label: 'Auditar SMS o correo sospechoso',
    prompt:
      'Me llegó un SMS diciendo que mi paquete está retenido y pide un pago urgente, ¿qué señales de estafa tiene y cómo debo actuar?',
    mode: 'fraud_audit',
  },
  {
    label: 'Plan de emergencia tras hacer clic',
    prompt:
      'Hice clic en un enlace sospechoso por error en mi PC, dame el plan de emergencia paso a paso ahora mismo.',
    mode: 'incident_response',
  },
  {
    label: 'Resumir estado actual de mi equipo',
    prompt:
      'Analiza el estado actual de mi equipo según ShieldGuard AI (escaneos, Ghost Mode y Smart Alarm) y dime qué conviene reforzar.',
    mode: 'pc_privacy',
  },
  {
    label: 'Redes oficiales de Forge Estudio',
    prompt:
      '¿Quién desarrolló ShieldGuard AI, qué funciones incluye y cuáles son sus redes sociales oficiales para seguirlos?',
    mode: 'general',
  },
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
  systemContextSummary = '',
  pendingAlarmCount = 0,
  onAppendMessage,
  onClearChat,
  onGoToAnalyzer,
  onNavigateTab,
}: AiAssistantPanelProps) {
  const [draft, setDraft] = useState('');
  const [selectedMode, setSelectedMode] = useState<ShieldBotModeId>('general');
  const [includeSystemContext, setIncludeSystemContext] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isSending]);

  const activeModeMeta =
    SHIELDBOT_MODES.find((m) => m.id === selectedMode) ?? SHIELDBOT_MODES[0];

  const sendPrompt = async (rawText: string, overrideMode?: ShieldBotModeId) => {
    const trimmed = rawText.trim();
    if (!trimmed || isSending) return;

    const modeToUse = overrideMode ?? selectedMode;
    if (overrideMode && overrideMode !== selectedMode) {
      setSelectedMode(overrideMode);
    }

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
    const contextToSend = includeSystemContext ? systemContextSummary : '';
    onAppendMessage(userMsg);
    setDraft('');
    setIsSending(true);

    try {
      let replyText = '';

      if (isElectron && window.shieldGuardElectron) {
        const res = await window.shieldGuardElectron.chatWithAssistant({
          message: trimmed,
          history: historyPayload,
          mode: modeToUse,
          systemContext: contextToSend,
        });
        replyText = res?.reply || '';
      } else {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: trimmed,
            history: historyPayload,
            mode: modeToUse,
            systemContext: contextToSend,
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
      <section className="relative overflow-hidden rounded-2xl border border-violet-400/35 bg-[#0A1428]/78 backdrop-blur-xl shadow-[0_0_38px_-14px_rgba(139,92,246,0.45),0_14px_40px_-20px_rgba(14,165,233,0.45)] lg:col-span-8">
        <div className="h-[1.5px] w-full bg-gradient-to-r from-cyan-400/60 via-violet-400 to-fuchsia-400/60" />

        {/* Assistant Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-sky-400/15 bg-[#071022]/85 px-6 py-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <ShieldBotAvatar size="sm" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base font-bold leading-snug tracking-tight text-slate-100">
                  ShieldBot AI · Inteligencia Avanzada
                </h1>
                <span className="rounded-md border border-emerald-400/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                  Acceso libre sin cuenta
                </span>
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                {activeModeMeta.shortDesc}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIncludeSystemContext((prev) => !prev)}
              aria-pressed={includeSystemContext}
              title="Permite a ShieldBot AI ver el resumen local de escaneos, Ghost Mode y Smart Alarm (sin datos personales)"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                includeSystemContext
                  ? 'border-violet-400/45 bg-violet-500/15 text-violet-200'
                  : 'border-slate-700 bg-[#131C2E] text-slate-400 hover:text-slate-200'
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              <span>Contexto PC {includeSystemContext ? 'ON' : 'OFF'}</span>
            </button>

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
        </div>

        {/* Mode Selector Bar */}
        <div
          role="group"
          aria-label="Modo de inteligencia de ShieldBot AI"
          className="flex flex-wrap items-center gap-2 border-b border-sky-400/10 bg-[#050C1B]/70 px-6 py-2.5"
        >
          {SHIELDBOT_MODES.map((mode) => {
            const active = selectedMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedMode(mode.id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap ${
                  active
                    ? 'border-violet-400/60 bg-gradient-to-r from-violet-600/35 to-cyan-500/20 text-white shadow-[0_0_16px_-6px_rgba(168,85,247,0.75)]'
                    : 'border-sky-400/15 bg-[#0B1426]/80 text-slate-300 hover:border-sky-400/35 hover:text-white'
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>

        {/* Message Thread */}
        <div
          ref={scrollRef}
          className="min-h-[340px] max-h-[450px] space-y-4 overflow-y-auto px-6 py-5"
        >
          {messages.length === 0 ? (
            <div className="flex flex-col items-center py-3 text-center">
              <ShieldBotAvatar size="md" />
              <h2 className="mt-3 text-lg font-semibold text-slate-100">
                Hola, soy ShieldBot AI. ¿En qué puedo protegerte hoy?
              </h2>
              <p className="mt-1 max-w-xl text-xs leading-relaxed text-slate-400">
                Pega cualquier mensaje sospechoso con <span className="font-mono text-cyan-300">Ctrl + V</span>, audita correos, revisa el estado real de tu PC o pregúntame sobre <strong className="text-violet-200">Forge Estudio</strong> y nuestras redes sociales.
              </p>

              <div className="mt-5 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2 text-left">
                {STARTER_PROMPTS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => void sendPrompt(item.prompt, item.mode)}
                    className="group rounded-xl border border-violet-400/20 bg-[#0B101B]/90 p-3.5 text-left transition-all hover:border-violet-400/50 hover:bg-[#10182C]"
                  >
                    <p className="text-xs font-semibold text-cyan-300 group-hover:text-violet-200">
                      {item.label}
                    </p>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-400">
                      {item.prompt}
                    </p>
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
                    className={`max-w-[88%] rounded-xl px-4 py-3 text-xs sm:text-sm leading-relaxed ${
                      isUser
                        ? 'border border-sky-500/35 bg-sky-500/15 text-slate-100'
                        : msg.isError
                          ? 'border border-red-500/40 bg-[#1B1218] text-red-300'
                          : 'border border-violet-400/20 bg-[#0B111D] text-slate-200'
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between gap-4 text-[11px] font-medium text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        {!isUser && <Bot className="h-3.5 w-3.5 text-violet-300" />}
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
              <div className="rounded-xl border border-violet-400/30 bg-[#0B111D] px-4 py-3 text-xs text-violet-200">
                ShieldBot AI está analizando tu consulta con contexto de seguridad...
              </div>
            </div>
          )}
        </div>

        {/* Quick One-Tap Workflows when in conversation */}
        {messages.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-sky-400/10 bg-[#060D1E]/75 px-6 py-2">
            <span className="text-[11px] font-medium text-slate-400">Acciones rápidas:</span>
            <button
              type="button"
              disabled={isSending}
              onClick={() =>
                void sendPrompt(
                  'Resume el estado actual de mi equipo y qué debería revisar primero.',
                  'pc_privacy',
                )
              }
              className="rounded-md border border-sky-400/20 bg-[#0B1426] px-2.5 py-1 text-[11px] text-slate-300 hover:border-cyan-400/50 hover:text-white disabled:opacity-50"
            >
              Estado de mi PC
            </button>
            <button
              type="button"
              disabled={isSending}
              onClick={() =>
                void sendPrompt(
                  '¿Cuáles son las redes sociales oficiales de Forge Estudio?',
                  'general',
                )
              }
              className="rounded-md border border-violet-400/25 bg-[#0B1426] px-2.5 py-1 text-[11px] text-violet-200 hover:border-violet-400/60 hover:text-white disabled:opacity-50"
            >
              Redes Forge Estudio
            </button>
          </div>
        )}

        {/* Input Form (Paste Ctrl+V & selection enabled inside input) */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2.5 border-t border-sky-400/15 bg-[#071022]/85 px-6 py-4"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Escribe tu duda o pega aquí con Ctrl + V un mensaje sospechoso..."
            aria-label="Escribe tu consulta para ShieldBot AI"
            disabled={isSending}
            className="flex-1 rounded-xl border border-sky-400/25 bg-[#050C1B]/90 px-3.5 py-2.5 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-400 focus:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={isSending || !draft.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 via-purple-500 to-cyan-400 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-[0_0_22px_-4px_rgba(168,85,247,0.75)] transition-all hover:brightness-110 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Send className="h-4 w-4" />
            <span>Enviar</span>
          </button>
        </form>
      </section>

      {/* Right Column: Emergency Guide & Integrated Module Shortcuts */}
      <aside className="space-y-5 lg:col-span-4">
        <section className="relative overflow-hidden rounded-2xl border border-sky-400/20 bg-[#0A1428]/78 p-5 backdrop-blur-xl shadow-[0_12px_36px_-18px_rgba(14,165,233,0.35)]">
          <div className="flex items-center gap-2">
            <LifeBuoy className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-white">
              ¿Ya hiciste clic en un enlace?
            </h2>
          </div>
          <ol className="mt-3.5 space-y-2.5 border-t border-sky-400/15 pt-3.5 text-xs leading-relaxed text-slate-300">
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

        <section className="rounded-2xl border border-violet-400/25 bg-[#0A1428]/78 p-5 backdrop-blur-xl shadow-[0_12px_36px_-18px_rgba(139,92,246,0.35)]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-cyan-300" />
            <h2 className="text-sm font-semibold text-white">
              Herramientas Conectadas
            </h2>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-300/90">
            Inspecciona URLs, audita permisos de Windows o revisa alertas en tiempo real desde un solo lugar.
          </p>

          <div className="mt-4 space-y-2">
            <button
              type="button"
              onClick={onGoToAnalyzer}
              className="flex w-full items-center justify-between rounded-xl border border-sky-400/25 bg-[#0E1B33]/80 px-3.5 py-2.5 text-xs font-medium text-slate-100 transition-colors hover:border-cyan-400/55 hover:bg-[#132544]"
            >
              <span className="inline-flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-sky-400" />
                <span>Analizador de URL / Texto</span>
              </span>
              <span className="text-[11px] text-sky-300">Abrir →</span>
            </button>

            {onNavigateTab && (
              <>
                <button
                  type="button"
                  onClick={() => onNavigateTab('ghost')}
                  className="flex w-full items-center justify-between rounded-xl border border-violet-400/25 bg-[#0E1B33]/80 px-3.5 py-2.5 text-xs font-medium text-slate-100 transition-colors hover:border-violet-400/55 hover:bg-[#16193A]"
                >
                  <span className="inline-flex items-center gap-2">
                    <EyeOff className="h-4 w-4 text-violet-300" />
                    <span>Ghost Mode (Privacidad)</span>
                  </span>
                  <span className="text-[11px] text-violet-300">Auditar →</span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigateTab('alerts')}
                  className="flex w-full items-center justify-between rounded-xl border border-violet-400/25 bg-[#0E1B33]/80 px-3.5 py-2.5 text-xs font-medium text-slate-100 transition-colors hover:border-amber-400/55 hover:bg-[#16193A]"
                >
                  <span className="inline-flex items-center gap-2">
                    <BellRing className="h-4 w-4 text-amber-300" />
                    <span>Centro de Alertas</span>
                  </span>
                  <span className="font-mono text-[11px] text-amber-300">
                    {pendingAlarmCount > 0 ? `${pendingAlarmCount} activa(s)` : 'Revisar →'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigateTab('forgestudio')}
                  className="flex w-full items-center justify-between rounded-xl border border-violet-400/35 bg-violet-500/10 px-3.5 py-2.5 text-xs font-medium text-violet-100 transition-colors hover:border-violet-400/65 hover:bg-violet-500/20"
                >
                  <span className="inline-flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-violet-300" />
                    <span>Forge Estudio · @forgestudioAI1</span>
                  </span>
                  <span className="text-[11px] text-violet-200">Ver X →</span>
                </button>
              </>
            )}
          </div>
        </section>
      </aside>
    </div>
  );
}
