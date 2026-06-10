"use client";

import { useEffect, useRef, useState } from "react";
import type { ChatMessage } from "@/lib/types";
import { PanelTitle } from "./Watchlist";

interface Props {
  messages: ChatMessage[];
  busy: boolean;
  onSend: (text: string) => void;
}

export default function ChatPanel({ messages, busy, onSend }: Props) {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages]);

  const submit = () => {
    const text = input.trim();
    if (!text || busy) return;
    onSend(text);
    setInput("");
  };

  return (
    <div className="flex h-full flex-col">
      <PanelTitle>AI Assistant</PanelTitle>

      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-3" data-testid="chat-log">
        {messages.length === 0 && (
          <div className="mt-6 text-center text-xs text-gray-600">
            Ask FinAlly to analyze your portfolio or execute trades.
            <div className="mt-3 space-y-1 text-[11px] text-gray-700">
              <p>&ldquo;Buy 10 shares of NVDA&rdquo;</p>
              <p>&ldquo;How is my portfolio doing?&rdquo;</p>
              <p>&ldquo;Add PYPL to my watchlist&rdquo;</p>
            </div>
          </div>
        )}

        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                m.role === "user"
                  ? "bg-accent-purple/30 text-gray-100"
                  : "bg-terminal-raised text-gray-200"
              }`}
            >
              {m.pending ? (
                <Spinner />
              ) : (
                <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
              )}
              {m.actions && m.actions.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {m.actions.map((a, i) => (
                    <span
                      key={i}
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                        a.success
                          ? "bg-gain/20 text-gain"
                          : "bg-loss/20 text-loss"
                      }`}
                    >
                      {a.success ? "✓" : "✕"} {a.detail}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="border-t border-terminal-border p-2">
        <div className="flex gap-1">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            rows={2}
            placeholder="Message FinAlly…"
            aria-label="Chat message"
            data-testid="chat-input"
            className="min-w-0 flex-1 resize-none rounded border border-terminal-border bg-terminal-bg px-2 py-1.5 text-sm text-gray-100 outline-none focus:border-accent-purple"
          />
          <button
            onClick={submit}
            disabled={busy}
            data-testid="chat-send"
            className="rounded bg-accent-purple px-3 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}

function Spinner() {
  return (
    <span className="flex items-center gap-1.5 text-gray-400">
      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-500 [animation-delay:-0.3s]" />
      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-500 [animation-delay:-0.15s]" />
      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-500" />
    </span>
  );
}
