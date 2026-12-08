"use client";

import { useEffect, useRef, useState } from "react";
import type { Language } from "@/lib/constants";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface Props {
  slug: string;
  businessName: string;
  languages: Language[];
  initialLanguage: Language;
  greetings: Record<Language, string>;
  embed: boolean;
}

const TEXTS: Record<Language, { placeholder: string; send: string; notice: string; limit: string }> = {
  es: {
    placeholder: "Escribí tu mensaje…",
    send: "Enviar",
    notice: "Asistente con IA. Tus datos solo se guardan si das tu consentimiento, para preparar una propuesta.",
    limit: "Llegamos al límite de esta conversación. ¡Gracias!",
  },
  en: {
    placeholder: "Type your message…",
    send: "Send",
    notice: "AI assistant. Your data is only stored with your consent, to prepare a proposal.",
    limit: "This conversation reached its limit. Thank you!",
  },
  pt: {
    placeholder: "Escreva sua mensagem…",
    send: "Enviar",
    notice: "Assistente com IA. Seus dados só são guardados com seu consentimento, para preparar uma proposta.",
    limit: "Esta conversa chegou ao limite. Obrigado!",
  },
};

const STORAGE_KEY = (slug: string) => `copiloto-chat-${slug}`;

export function ChatWindow({ slug, businessName, languages, initialLanguage, greetings, embed }: Props) {
  const [language, setLanguage] = useState<Language>(initialLanguage);
  const [messages, setMessages] = useState<Message[]>([{ role: "assistant", content: greetings[initialLanguage] }]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const t = TEXTS[language];

  // Retomamos la conversación si la persona recarga la página.
  useEffect(() => {
    const saved = sessionStorage.getItem(STORAGE_KEY(slug));
    if (!saved) return;
    try {
      const data = JSON.parse(saved) as { conversationId: string; messages: Message[]; language: Language };
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restauramos estado guardado una sola vez
      setConversationId(data.conversationId);
      setMessages(data.messages);
      setLanguage(data.language);
    } catch {
      sessionStorage.removeItem(STORAGE_KEY(slug));
    }
  }, [slug]);

  useEffect(() => {
    if (conversationId) {
      sessionStorage.setItem(STORAGE_KEY(slug), JSON.stringify({ conversationId, messages, language }));
    }
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [conversationId, messages, language, slug]);

  function changeLanguage(next: Language) {
    setLanguage(next);
    // Solo se puede cambiar el saludo antes de empezar a conversar.
    if (!conversationId) setMessages([{ role: "assistant", content: greetings[next] }]);
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    setInput("");
    setError(null);
    setSending(true);
    setMessages((m) => [...m, { role: "user", content: text }, { role: "assistant", content: "" }]);

    const updateLast = (fn: (content: string) => string) =>
      setMessages((m) => [...m.slice(0, -1), { role: "assistant", content: fn(m[m.length - 1].content) }]);

    try {
      const response = await fetch(`/api/chat/${slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, message: text, language }),
      });
      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error ?? "Error");
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line);
          if (event.type === "conversation") setConversationId(event.id);
          if (event.type === "text") updateLast((c) => c + event.delta);
          if (event.type === "replace") updateLast(() => event.text);
          if (event.type === "done" && event.limitReached) setFinished(true);
          if (event.type === "error") throw new Error(event.message);
        }
      }
    } catch (err) {
      setMessages((m) => (m[m.length - 1]?.content === "" ? m.slice(0, -1) : m));
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className={`flex flex-col bg-white ${embed ? "h-full" : "h-[80vh] w-full max-w-lg rounded-2xl border border-slate-200 shadow-lg"}`}>
      <header className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <div>
          <p className="font-semibold">{businessName}</p>
          <p className="text-xs text-slate-500">{t.notice}</p>
        </div>
        {languages.length > 1 && (
          <select className="input w-auto py-1 text-xs" value={language} onChange={(e) => changeLanguage(e.target.value as Language)}>
            {languages.map((l) => (
              <option key={l} value={l}>
                {l.toUpperCase()}
              </option>
            ))}
          </select>
        )}
      </header>
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <p
              className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3 py-2 text-sm ${
                m.role === "user" ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-800"
              }`}
            >
              {m.content || <span className="animate-pulse">…</span>}
            </p>
          </div>
        ))}
        {error && <p className="text-center text-xs text-red-600">{error}</p>}
        {finished && <p className="text-center text-xs text-slate-500">{t.limit}</p>}
        <div ref={bottomRef} />
      </div>
      <form onSubmit={send} className="flex gap-2 border-t border-slate-200 p-3">
        <input
          className="input flex-1"
          maxLength={1000}
          placeholder={t.placeholder}
          value={input}
          disabled={finished}
          onChange={(e) => setInput(e.target.value)}
        />
        <button className="btn-primary" disabled={sending || finished || !input.trim()}>
          {t.send}
        </button>
      </form>
    </div>
  );
}
