"use client";

import { useState } from "react";

interface TradeBarProps {
  onTrade: (ticker: string, side: "buy" | "sell", quantity: number) => Promise<void>;
  defaultTicker?: string;
}

export function TradeBar({ onTrade, defaultTicker = "" }: TradeBarProps) {
  const [ticker, setTicker] = useState(defaultTicker);
  const [quantity, setQuantity] = useState("");
  const [loading, setLoading] = useState<"buy" | "sell" | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const execute = async (side: "buy" | "sell") => {
    const t = ticker.trim().toUpperCase();
    const q = parseFloat(quantity);
    if (!t || !q || q <= 0) {
      setFeedback({ type: "err", msg: "Enter a valid ticker and quantity" });
      return;
    }
    setLoading(side);
    setFeedback(null);
    try {
      await onTrade(t, side, q);
      setFeedback({ type: "ok", msg: `${side === "buy" ? "Bought" : "Sold"} ${q} ${t}` });
      setQuantity("");
    } catch (e: any) {
      setFeedback({ type: "err", msg: e.message || "Trade failed" });
    } finally {
      setLoading(null);
    }
  };

  const inputStyle: React.CSSProperties = {
    background: "rgba(8,12,18,0.6)",
    border: "1px solid #21262d",
    color: "#e2e8f0",
    borderRadius: 8,
    padding: "7px 10px",
    fontSize: 12,
    fontFamily: "'JetBrains Mono', monospace",
    outline: "none",
    transition: "border-color 0.2s, box-shadow 0.2s",
    width: "100%",
  };

  return (
    <div
      style={{
        padding: "12px",
        borderTop: "1px solid #21262d",
        background: "linear-gradient(180deg, rgba(17,23,32,0.6) 0%, rgba(8,12,18,0.8) 100%)",
      }}
    >
      {/* Label */}
      <div
        style={{
          fontSize: 9,
          fontWeight: 700,
          letterSpacing: "0.2em",
          color: "#38bdf8",
          textTransform: "uppercase",
          marginBottom: 8,
          display: "flex",
          alignItems: "center",
          gap: 6,
        }}
      >
        <span style={{ color: "#38bdf8", opacity: 0.6 }}>◈</span>
        Execute Trade
      </div>

      {/* Inputs */}
      <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
        <div style={{ flex: 1 }}>
          <input
            value={ticker}
            onChange={(e) => setTicker(e.target.value.toUpperCase())}
            placeholder="AAPL"
            maxLength={5}
            style={inputStyle}
            onFocus={(e) => {
              e.target.style.borderColor = "rgba(56,189,248,0.4)";
              e.target.style.boxShadow = "0 0 0 3px rgba(56,189,248,0.08)";
            }}
            onBlur={(e) => {
              e.target.style.borderColor = "#21262d";
              e.target.style.boxShadow = "none";
            }}
          />
        </div>
        <div style={{ width: 64 }}>
          <input
            type="number"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            placeholder="Qty"
            min={1}
            style={inputStyle}
            onFocus={(e) => {
              e.target.style.borderColor = "rgba(56,189,248,0.4)";
              e.target.style.boxShadow = "0 0 0 3px rgba(56,189,248,0.08)";
            }}
            onBlur={(e) => {
              e.target.style.borderColor = "#21262d";
              e.target.style.boxShadow = "none";
            }}
          />
        </div>
      </div>

      {/* Buttons */}
      <div style={{ display: "flex", gap: 6 }}>
        <button
          onClick={() => execute("buy")}
          disabled={loading !== null}
          className="btn-buy"
          style={{
            flex: 1,
            padding: "8px 0",
            borderRadius: 8,
            border: "none",
            fontSize: 12,
            fontWeight: 800,
            letterSpacing: "0.08em",
            color: "#fff",
            cursor: loading !== null ? "not-allowed" : "pointer",
            opacity: loading !== null ? 0.5 : 1,
            fontFamily: "'Inter', sans-serif",
          }}
        >
          {loading === "buy" ? "…" : "▲ BUY"}
        </button>
        <button
          onClick={() => execute("sell")}
          disabled={loading !== null}
          className="btn-sell"
          style={{
            flex: 1,
            padding: "8px 0",
            borderRadius: 8,
            border: "none",
            fontSize: 12,
            fontWeight: 800,
            letterSpacing: "0.08em",
            color: "#fff",
            cursor: loading !== null ? "not-allowed" : "pointer",
            opacity: loading !== null ? 0.5 : 1,
            fontFamily: "'Inter', sans-serif",
          }}
        >
          {loading === "sell" ? "…" : "▼ SELL"}
        </button>
      </div>

      {/* Feedback */}
      {feedback && (
        <div
          style={{
            marginTop: 8,
            padding: "5px 10px",
            borderRadius: 6,
            fontSize: 11,
            fontFamily: "'JetBrains Mono', monospace",
            color: feedback.type === "ok" ? "#22c55e" : "#ef4444",
            background: feedback.type === "ok" ? "rgba(34,197,94,0.08)" : "rgba(239,68,68,0.08)",
            border: `1px solid ${feedback.type === "ok" ? "rgba(34,197,94,0.25)" : "rgba(239,68,68,0.25)"}`,
            boxShadow: feedback.type === "ok" ? "0 0 8px rgba(34,197,94,0.1)" : "0 0 8px rgba(239,68,68,0.1)",
          }}
        >
          {feedback.type === "ok" ? "✓ " : "✗ "}{feedback.msg}
        </div>
      )}
    </div>
  );
}
