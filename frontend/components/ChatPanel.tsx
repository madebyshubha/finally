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
      style={{ borderLeft: "1px solid #21262d", background: "linear-gradient(180deg, #0d1117 0%, #080c12 100%)" }}
    >
      {/* Header */}
      <div
        className="shrink-0 px-4 py-3 flex items-center gap-2"
        style={{
          background: "linear-gradient(180deg, #111720 0%, #0d1117 100%)",
          borderBottom: "1px solid #21262d",
          boxShadow: "0 1px 0 rgba(168,85,247,0.08)",
        }}
      >
        {/* AI icon */}
        <div
          style={{
            width: 22, height: 22, borderRadius: 6,
            background: "linear-gradient(135deg, #7c3aed, #a855f7)",
            boxShadow: "0 0 8px rgba(168,85,247,0.5)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 11, flexShrink: 0,
          }}
        >
          ✦
        </div>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#e2e8f0", letterSpacing: "0.05em" }}>AI Assistant</div>
          <div style={{ fontSize: 9, color: "#6e7681", letterSpacing: "0.1em" }}>POWERED BY OPENROUTER</div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3" style={{ gap: 12, display: "flex", flexDirection: "column" }}>
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            <div style={{ maxWidth: "88%" }}>
              {/* Bubble */}
              <div
                style={
                  msg.role === "user"
                    ? {
                        padding: "8px 12px",
                        borderRadius: "12px 12px 2px 12px",
                        background: "linear-gradient(135deg, #7c3aed, #a855f7)",
                        boxShadow: "0 2px 8px rgba(168,85,247,0.3)",
                        fontSize: 12,
                        color: "#fff",
                        lineHeight: 1.5,
                      }
                    : {
                        padding: "8px 12px",
                        borderRadius: "12px 12px 12px 2px",
                        background: "rgba(17,23,32,0.9)",
                        border: "1px solid rgba(56,189,248,0.12)",
                        boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
                        fontSize: 12,
                        color: "#c9d1d9",
                        lineHeight: 1.5,
                      }
                }
              >
                <p className="whitespace-pre-wrap">{msg.content}</p>
              </div>

              {/* Trade confirmations */}
              {msg.trades_executed && msg.trades_executed.length > 0 && (
                <div style={{ marginTop: 4, display: "flex", flexDirection: "column", gap: 3 }}>
                  {msg.trades_executed.map((t, j) => (
                    <div
                      key={j}
                      style={{
                        padding: "4px 10px",
                        borderRadius: 6,
                        background: t.side === "buy" ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)",
                        border: `1px solid ${t.side === "buy" ? "rgba(34,197,94,0.3)" : "rgba(239,68,68,0.3)"}`,
                        boxShadow: t.side === "buy" ? "0 0 6px rgba(34,197,94,0.15)" : "0 0 6px rgba(239,68,68,0.15)",
                        color: t.side === "buy" ? "#22c55e" : "#ef4444",
                        fontSize: 11,
                        fontFamily: "'JetBrains Mono', monospace",
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                      }}
                    >
                      <span style={{ fontSize: 10 }}>{t.side === "buy" ? "▲" : "▼"}</span>
                      <span>{t.side.toUpperCase()} {t.quantity} {t.ticker} @ ${t.price.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Watchlist changes */}
              {msg.watchlist_changes && msg.watchlist_changes.length > 0 && (
                <div style={{ marginTop: 4, display: "flex", flexDirection: "column", gap: 3 }}>
                  {msg.watchlist_changes.map((wl, j) => (
                    <div
                      key={j}
                      style={{
                        padding: "4px 10px",
                        borderRadius: 6,
                        background: "rgba(56,189,248,0.08)",
                        border: "1px solid rgba(56,189,248,0.2)",
                        color: "#38bdf8",
                        fontSize: 11,
                        fontFamily: "'JetBrains Mono', monospace",
                      }}
                    >
                      {wl.action === "add" ? "＋" : "－"} {wl.ticker} watchlist
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {/* Thinking indicator */}
        {loading && (
          <div className="flex justify-start">
            <div
              style={{
                padding: "10px 14px",
                borderRadius: "12px 12px 12px 2px",
                background: "rgba(17,23,32,0.9)",
                border: "1px solid rgba(56,189,248,0.12)",
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <span style={{ fontSize: 9, color: "#6e7681", letterSpacing: "0.1em" }}>THINKING</span>
              <div style={{ display: "flex", gap: 3, alignItems: "center" }}>
                <div className="typing-dot" />
                <div className="typing-dot" />
                <div className="typing-dot" />
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div
        className="shrink-0 p-3"
        style={{
          borderTop: "1px solid #21262d",
          background: "rgba(8,12,18,0.8)",
        }}
      >
        <div style={{ display: "flex", gap: 8 }}>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage()}
            placeholder="Ask about your portfolio…"
            disabled={loading}
            style={{
              flex: 1,
              padding: "8px 12px",
              borderRadius: 8,
              fontSize: 12,
              background: "rgba(17,23,32,0.8)",
              border: "1px solid #30363d",
              color: "#c9d1d9",
              outline: "none",
              transition: "border-color 0.2s, box-shadow 0.2s",
              fontFamily: "'Inter', sans-serif",
            }}
            onFocus={(e) => {
              e.target.style.borderColor = "rgba(168,85,247,0.5)";
              e.target.style.boxShadow = "0 0 0 3px rgba(168,85,247,0.1)";
            }}
            onBlur={(e) => {
              e.target.style.borderColor = "#30363d";
              e.target.style.boxShadow = "none";
            }}
          />
          <button
            onClick={sendMessage}
            disabled={loading || !input.trim()}
            style={{
              padding: "8px 14px",
              borderRadius: 8,
              fontSize: 12,
              fontWeight: 700,
              border: "none",
              cursor: loading || !input.trim() ? "not-allowed" : "pointer",
              opacity: loading || !input.trim() ? 0.4 : 1,
              background: "linear-gradient(135deg, #7c3aed, #a855f7)",
              color: "#fff",
              boxShadow: loading || !input.trim() ? "none" : "0 0 12px rgba(168,85,247,0.4)",
              transition: "all 0.2s",
              letterSpacing: "0.03em",
            }}
          >
            Send ↑
          </button>
        </div>
      </div>
    </div>
  );
}
