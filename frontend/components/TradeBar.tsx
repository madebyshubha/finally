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

  return (
    <div className="p-3" style={{ borderTop: "1px solid #30363d" }}>
      <div
        className="text-xs font-semibold uppercase tracking-widest mb-2"
        style={{ color: "#8b949e" }}
      >
        Trade
      </div>
      <div className="flex gap-2 mb-2">
        <input
          value={ticker}
          onChange={(e) => setTicker(e.target.value.toUpperCase())}
          placeholder="Ticker"
          maxLength={5}
          className="flex-1 min-w-0 px-2 py-1.5 rounded text-xs font-mono outline-none"
          style={{ backgroundColor: "#0d1117", border: "1px solid #30363d", color: "#c9d1d9" }}
        />
        <input
          type="number"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          placeholder="Qty"
          min={1}
          className="w-16 px-2 py-1.5 rounded text-xs font-mono outline-none"
          style={{ backgroundColor: "#0d1117", border: "1px solid #30363d", color: "#c9d1d9" }}
        />
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => execute("buy")}
          disabled={loading !== null}
          className="flex-1 py-1.5 rounded text-xs font-bold disabled:opacity-40 transition-opacity"
          style={{ backgroundColor: "#3fb950", color: "#0d1117" }}
        >
          {loading === "buy" ? "…" : "BUY"}
        </button>
        <button
          onClick={() => execute("sell")}
          disabled={loading !== null}
          className="flex-1 py-1.5 rounded text-xs font-bold disabled:opacity-40 transition-opacity"
          style={{ backgroundColor: "#f85149", color: "#ffffff" }}
        >
          {loading === "sell" ? "…" : "SELL"}
        </button>
      </div>
      {feedback && (
        <div
          className="mt-2 text-xs px-2 py-1 rounded"
          style={{
            color: feedback.type === "ok" ? "#3fb950" : "#f85149",
            backgroundColor: feedback.type === "ok" ? "rgba(63,185,80,0.1)" : "rgba(248,81,73,0.1)",
          }}
        >
          {feedback.msg}
        </div>
      )}
    </div>
  );
}
