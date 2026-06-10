"use client";

import { useState, useRef, useEffect } from "react";
import type { TradeResult } from "@/lib/api";

interface Message {
  role: "user" | "assistant";
  content: string;
  trades_executed?: TradeResult[];
  watchlist_changes?: { ticker: string; action: string }[];
}

interface ChatPanelProps {
  onTradeExecuted: () => void;
}

export function ChatPanel({ onTradeExecuted }: ChatPanelProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "I'm FinAlly, your AI trading assistant. Ask me about your portfolio, and I can analyze positions and execute trades for you.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendMessage = async () => {
    const msg = input.trim();
    if (!msg || loading) return;
    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: msg }]);
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg }),
      });
      if (!res.ok) throw new Error("Request failed");
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.message,
          trades_executed: data.trades_executed,
          watchlist_changes: data.watchlist_changes,
        },
      ]);
      if (data.trades_executed?.length > 0) {
        onTradeExecuted();
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Sorry, I encountered an error. Please try again." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="flex flex-col h-full"
      style={{ borderLeft: "1px solid #30363d" }}
    >
      <div
        className="px-3 py-2 text-xs font-semibold uppercase tracking-widest shrink-0"
        style={{ color: "#8b949e", borderBottom: "1px solid #30363d", backgroundColor: "#161b22" }}
      >
        AI Assistant
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className="max-w-[90%]">
              <div
                className="text-xs px-3 py-2 rounded-lg"
                style={
                  msg.role === "user"
                    ? { backgroundColor: "#753991", color: "#ffffff" }
                    : { backgroundColor: "#161b22", color: "#c9d1d9", border: "1px solid #30363d" }
                }
              >
                <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
              </div>

              {/* Trade confirmations */}
              {msg.trades_executed && msg.trades_executed.length > 0 && (
                <div className="mt-1 space-y-1">
                  {msg.trades_executed.map((t, j) => (
                    <div
                      key={j}
                      className="text-xs px-2 py-1 rounded flex items-center gap-1"
                      style={{
                        backgroundColor: t.side === "buy" ? "rgba(63,185,80,0.15)" : "rgba(248,81,73,0.15)",
                        color: t.side === "buy" ? "#3fb950" : "#f85149",
                        border: `1px solid ${t.side === "buy" ? "rgba(63,185,80,0.3)" : "rgba(248,81,73,0.3)"}`,
                      }}
                    >
                      <span>{t.side === "buy" ? "▲" : "▼"}</span>
                      <span className="font-mono">
                        {t.side.toUpperCase()} {t.quantity} {t.ticker} @ ${t.price.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Watchlist changes */}
              {msg.watchlist_changes && msg.watchlist_changes.length > 0 && (
                <div className="mt-1 space-y-1">
                  {msg.watchlist_changes.map((wl, j) => (
                    <div
                      key={j}
                      className="text-xs px-2 py-1 rounded"
                      style={{
                        backgroundColor: "rgba(32,157,215,0.1)",
                        color: "#209dd7",
                        border: "1px solid rgba(32,157,215,0.25)",
                      }}
                    >
                      <span className="font-mono">
                        {wl.action === "add" ? "+" : "−"} {wl.ticker} watchlist
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div
              className="text-xs px-3 py-2 rounded-lg"
              style={{ backgroundColor: "#161b22", border: "1px solid #30363d", color: "#8b949e" }}
            >
              <span className="animate-pulse">Thinking…</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="p-3 shrink-0" style={{ borderTop: "1px solid #30363d" }}>
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage()}
            placeholder="Ask about your portfolio…"
            disabled={loading}
            className="flex-1 px-3 py-2 rounded text-xs outline-none disabled:opacity-50"
            style={{
              backgroundColor: "#0d1117",
              border: "1px solid #30363d",
              color: "#c9d1d9",
            }}
          />
          <button
            onClick={sendMessage}
            disabled={loading || !input.trim()}
            className="px-3 py-2 rounded text-xs font-bold disabled:opacity-40 transition-opacity"
            style={{ backgroundColor: "#753991", color: "#ffffff" }}
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
