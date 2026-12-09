import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Compass,
  Home,
  Loader2,
  MessageCircle,
  RotateCcw,
  Send,
  Sparkles,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { AppView, UserProfile } from '../types/lunaria';
import { getWelcomeWord } from '../utils/genderText';

const SHUI_AVATAR_URL = '/src/assets/images/shui_bunny_mascot_1796831460144.jpg';

interface ShuiMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
}

interface ShuiAssistantModalProps {
  open: boolean;
  user: UserProfile;
  activeView: AppView;
  onGetToken: (forceRefresh?: boolean) => Promise<string>;
  onNavigate: (view: AppView, openUserSearch?: boolean) => void;
  onClose: () => void;
}

const STARTER_QUESTIONS = [
  '¿Cómo creo mi ficha o wiki de personaje?',
  '¿Cómo entro a una comunidad, sala e hilo de lugar?',
  '¿Cómo uso </turno>, <titulo> y <cita> en el rol?',
  '¿Cómo busco usuarios, agrego amigos y abro un chat 1v1?',
  '¿Cómo subo mi foto de perfil y personalizo los colores?',
];

function renderInlineFormatting(line: string): React.ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[var(--lunaria-ink)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded-md bg-[var(--lunaria-blush)] text-[var(--lunaria-accent)] font-mono text-[11px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderShuiText(text: string): React.ReactNode {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 leading-relaxed">
      {lines.map((rawLine, idx) => {
        const trimmed = rawLine.trim();
        if (!trimmed) {
          return <div key={idx} className="h-1" />;
        }
        const bulletMatch = trimmed.match(/^[-*•]\s+(.*)$/);
        if (bulletMatch) {
          return (
            <div key={idx} className="flex items-start gap-1.5 pl-1">
              <span className="text-[var(--lunaria-accent)] font-bold mt-0.5">•</span>
              <span>{renderInlineFormatting(bulletMatch[1])}</span>
            </div>
          );
        }
        const numMatch = trimmed.match(/^(\d+[.)])\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={idx} className="flex items-start gap-1.5 pl-1">
              <span className="text-[var(--lunaria-accent)] font-bold shrink-0">{numMatch[1]}</span>
              <span>{renderInlineFormatting(numMatch[2])}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineFormatting(trimmed)}</p>;
      })}
    </div>
  );
}

export const ShuiAssistantModal: React.FC<ShuiAssistantModalProps> = ({
  open,
  user,
  activeView,
  onGetToken,
  onNavigate,
  onClose,
}) => {
  const buildGreeting = (): ShuiMessage => ({
    id: 'shui-welcome',
    role: 'model',
    text: `¡Hola, **${user.displayName}**! ${getWelcomeWord(user.gender)} a Lunaria 🐇☾\nSoy **Shui**, el conejito guía. Puedes preguntarme cualquier duda sobre cómo crear tu ficha, entrar a comunidades, abrir hilos de lugares, usar plantillas \`</>\` o encontrar compañeros de rol.`,
  });

  const [messages, setMessages] = useState<ShuiMessage[]>(() => [buildGreeting()]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastQuestion, setLastQuestion] = useState<string>('');
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [open, messages, sending, errorMsg]);

  if (!open) return null;

  async function sendQuestionToServer(clean: string, historyPayload: { role: 'user' | 'model'; text: string }[]) {
    const postOnce = async (forceRefresh: boolean) => {
      const authToken = await onGetToken(forceRefresh);
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 25000);
      try {
        return await fetch('/api/shui/chat', {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          },
          body: JSON.stringify({
            message: clean,
            history: historyPayload,
            activeView,
            userName: user.displayName,
            userGender: user.gender || 'neutral',
          }),
        });
      } finally {
        window.clearTimeout(timer);
      }
    };

    let res = await postOnce(false);
    if (res.status === 401) {
      res = await postOnce(true);
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok || typeof data.reply !== 'string') {
      throw new Error(data.error || 'No se pudo obtener respuesta de Shui.');
    }
    return data.reply as string;
  }

  async function askShui(questionText: string, isRetry = false) {
    const clean = questionText.trim();
    if (!clean || sending) return;
    setErrorMsg(null);
    setLastQuestion(clean);

    const historyPayload = messages
      .filter((m) => m.id !== 'shui-welcome')
      .slice(-10)
      .map((m) => ({ role: m.role, text: m.text }));

    if (!isRetry) {
      const userMsg: ShuiMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: clean,
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput('');
    }
    setSending(true);

    try {
      const reply = await sendQuestionToServer(clean, historyPayload);
      setLastQuestion('');
      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: 'model',
          text: reply,
        },
      ]);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setErrorMsg('Shui tardó demasiado en responder. Pulsa Reintentar para volver a consultarle.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Ocurrió un error al consultar a Shui.');
      }
    } finally {
      setSending(false);
    }
  }

  function handleReset() {
    setMessages([buildGreeting()]);
    setErrorMsg(null);
    setLastQuestion('');
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="parchment-card w-full sm:max-w-lg h-[88dvh] sm:h-[620px] rounded-t-3xl sm:rounded-3xl border border-[var(--lunaria-border)] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="nocturnal-stars px-4 py-3.5 border-b champagne-border flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative shrink-0">
              <img
                src={SHUI_AVATAR_URL}
                alt="Shui el Conejito Guía"
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-full object-cover border-2 border-[#F4C6D5] shadow-md"
              />
              <span
                className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-400 border-2 border-[#271521]"
                title="Shui en línea"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="font-serif font-bold text-base text-[#FFF5F7] truncate">
                  Shui • Conejito Guía
                </h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/15 text-[#F4C6D5] font-semibold">
                  Ayuda 🐇
                </span>
              </div>
              <p className="text-[11px] text-[#F4D8E1]/85 truncate">
                Orientación rápida para nuevos en Lunaria ☾
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleReset}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-[#F4D8E1]"
              title="Reiniciar conversación con Shui"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-[#FFF5F7]"
              title="Cerrar guía de Shui"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Quick Section Shortcuts */}
        <div className="px-3.5 py-2 bg-[var(--lunaria-blush)]/75 border-b border-[var(--lunaria-border)] flex items-center gap-1.5 overflow-x-auto shrink-0">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--lunaria-ink-muted)] shrink-0 mr-1">
            Ir a:
          </span>
          {(
            [
              { label: 'Muro', view: 'inicio' as AppView, icon: <Home className="w-3 h-3" /> },
              { label: 'Comunidades', view: 'comunidades' as AppView, icon: <Compass className="w-3 h-3" /> },
              { label: 'Chats', view: 'chats' as AppView, icon: <MessageCircle className="w-3 h-3" /> },
              { label: 'Wikis', view: 'wikis' as AppView, icon: <BookOpen className="w-3 h-3" /> },
              { label: 'Mi Perfil', view: 'perfil' as AppView, icon: <UserIcon className="w-3 h-3" /> },
            ] as const
          ).map((nav) => (
            <button
              key={nav.view}
              type="button"
              onClick={() => {
                onNavigate(nav.view, false);
                onClose();
              }}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 shrink-0 transition-colors ${
                activeView === nav.view
                  ? 'bg-[var(--lunaria-accent)] text-white'
                  : 'bg-[var(--lunaria-surface)] text-[var(--lunaria-ink)] border border-[var(--lunaria-border)] hover:border-[var(--lunaria-accent)]'
              }`}
            >
              {nav.icon}
              <span>{nav.label}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              onNavigate(activeView, true);
              onClose();
            }}
            className="px-2.5 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 shrink-0 bg-[var(--lunaria-surface)] text-[var(--lunaria-ink)] border border-[var(--lunaria-border)] hover:border-[var(--lunaria-accent)]"
          >
            <Users className="w-3 h-3" />
            <span>Buscar Usuarios</span>
          </button>
        </div>

        {/* Messages Area */}
        <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 bg-[var(--lunaria-bg)]/50">
          {messages.map((m) => {
            const isShui = m.role === 'model';
            return (
              <div
                key={m.id}
                className={`flex items-end gap-2 ${isShui ? 'justify-start' : 'justify-end'}`}
              >
                {isShui && (
                  <img
                    src={SHUI_AVATAR_URL}
                    alt="Shui"
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full object-cover border border-[var(--lunaria-border)] shrink-0 mb-0.5"
                  />
                )}
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs shadow-xs ${
                    isShui
                      ? 'bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] text-[var(--lunaria-ink)] rounded-bl-sm'
                      : 'bg-gradient-to-r from-[var(--lunaria-accent)] to-[var(--lunaria-accent-2)] text-white rounded-br-sm'
                  }`}
                >
                  {isShui ? renderShuiText(m.text) : <p className="whitespace-pre-wrap">{m.text}</p>}
                </div>
              </div>
            );
          })}

          {sending && (
            <div className="flex items-end gap-2 justify-start">
              <img
                src={SHUI_AVATAR_URL}
                alt="Shui"
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full object-cover border border-[var(--lunaria-border)] shrink-0"
              />
              <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] text-xs text-[var(--lunaria-ink-muted)] inline-flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--lunaria-accent)]" />
                <span>Shui está moviendo las orejitas... ✦</span>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-400/30 text-rose-700 text-xs flex items-center justify-between gap-2">
              <span>{errorMsg}</span>
              {lastQuestion && (
                <button
                  type="button"
                  onClick={() => askShui(lastQuestion, true)}
                  className="px-2.5 py-1 rounded-full bg-rose-600 text-white text-[11px] font-semibold shrink-0 hover:bg-rose-700"
                >
                  Reintentar
                </button>
              )}
            </div>
          )}

          {/* Starter Question Chips */}
          <div className="pt-1 space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--lunaria-ink-muted)] inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[var(--lunaria-accent)]" />
              <span>Dudas frecuentes para empezar</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {STARTER_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={sending}
                  onClick={() => askShui(q)}
                  className="text-left px-3 py-1.5 rounded-2xl bg-[var(--lunaria-surface)] hover:bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] hover:border-[var(--lunaria-accent)] text-[11px] text-[var(--lunaria-ink)] transition-colors disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            askShui(input);
          }}
          className="p-3 bg-[var(--lunaria-surface)] border-t border-[var(--lunaria-border)] flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Pregúntale a Shui cualquier duda sobre Lunaria..."
            disabled={sending}
            maxLength={500}
            className="flex-1 min-w-0 px-3.5 py-2 rounded-full bg-[var(--lunaria-bg)] border border-[var(--lunaria-border)] text-xs text-[var(--lunaria-ink)] placeholder-[var(--lunaria-ink-muted)] focus:outline-none focus:border-[var(--lunaria-accent)]"
          />
          <button
            type="submit"
            disabled={!input.trim() || sending}
            className="px-4 py-2 rounded-full bg-gradient-to-r from-[var(--lunaria-accent)] to-[var(--lunaria-accent-2)] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-45 shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Enviar</span>
          </button>
        </form>
      </div>
    </div>
  );
};
