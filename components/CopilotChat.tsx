"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

type Message =
  | { kind: "user"; text: string }
  | { kind: "bot"; text: string }
  | { kind: "error"; text: string };

const MAX_LENGTH = 500;

export function CopilotChat({
  role,
  suggestions,
}: {
  role: "Operaciones" | "Comercial";
  suggestions: string[];
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [messages, loading]);

  async function ask(question: string) {
    const q = question.trim();
    if (!q || loading) return;
    setMessages((m) => [...m, { kind: "user", text: q }]);
    setDraft("");
    setLoading(true);
    try {
      const res = await fetch("/api/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q, role }),
      });
      const data = (await res.json().catch(() => ({}))) as { answer?: string; error?: string };
      if (res.ok && data.answer) {
        setMessages((m) => [...m, { kind: "bot", text: data.answer! }]);
      } else {
        setMessages((m) => [
          ...m,
          { kind: "error", text: data.error ?? "El copiloto no pudo responder. Intente de nuevo." },
        ]);
      }
    } catch {
      setMessages((m) => [
        ...m,
        { kind: "error", text: "No hay conexión con el portal. Revise su red e intente de nuevo." },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void ask(draft);
  }

  return (
    <div className="panel p-4 sm:p-5">
      <div className="flex flex-wrap gap-2" aria-label="Preguntas sugeridas">
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => void ask(s)}
            disabled={loading}
            className="text-sm px-3 py-1.5 rounded-full border border-coolant text-coolant bg-white hover:bg-[var(--coolant-soft)] disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
          >
            {s}
          </button>
        ))}
      </div>

      <div
        className="mt-4 flex flex-col gap-3 min-h-24 max-h-[32rem] overflow-y-auto pr-1"
        aria-live="polite"
      >
        {messages.length === 0 && !loading ? (
          <p className="muted text-sm">
            Pregunte sobre el inventario actual. El copiloto responde con los mismos datos que ve
            en esta página.
          </p>
        ) : null}
        {messages.map((m, i) =>
          m.kind === "user" ? (
            <p key={i} className="bubble-user">
              {m.text}
            </p>
          ) : m.kind === "bot" ? (
            <div key={i} className="bubble-bot">
              {m.text}
            </div>
          ) : (
            <p key={i} className="bubble-error" role="alert">
              {m.text}
            </p>
          ),
        )}
        {loading ? (
          <p className="bubble-bot pulse muted" role="status">
            El copiloto está consultando el inventario…
          </p>
        ) : null}
        <div ref={endRef} />
      </div>

      <form onSubmit={onSubmit} className="mt-4 flex flex-col sm:flex-row gap-2">
        <label htmlFor={`q-${role}`} className="sr-only">
          Pregunta para el copiloto
        </label>
        <textarea
          id={`q-${role}`}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void ask(draft);
            }
          }}
          maxLength={MAX_LENGTH}
          rows={2}
          placeholder="Escriba su pregunta"
          className="flex-1 resize-y rounded-md border border-rule bg-white px-3 py-2"
        />
        <div className="flex sm:flex-col items-center sm:items-stretch gap-2">
          <button
            type="submit"
            disabled={loading || draft.trim().length === 0}
            className="rounded-md bg-coolant text-white font-semibold px-5 py-2 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
          >
            Preguntar
          </button>
          <span className="text-xs muted num text-right">
            {draft.length}/{MAX_LENGTH}
          </span>
        </div>
      </form>
    </div>
  );
}
