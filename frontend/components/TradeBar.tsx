"use client";

import { useState } from "react";
import type { TradeSide } from "@/lib/types";

interface Props {
  defaultTicker: string | null;
  onTrade: (ticker: string, qty: number, side: TradeSide) => Promise<void>;
}

export default function TradeBar({ defaultTicker, onTrade }: Props) {
  const [ticker, setTicker] = useState("");
  const [qty, setQty] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const effectiveTicker = (ticker || defaultTicker || "").toUpperCase();

  const execute = async (side: TradeSide) => {
    const t = effectiveTicker.trim();
    const q = parseFloat(qty);
    if (!t) {
      setMsg({ text: "Enter a ticker", ok: false });
      return;
    }
    if (!q || q <= 0) {
      setMsg({ text: "Enter a valid quantity", ok: false });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      await onTrade(t, q, side);
      setMsg({ text: `${side === "buy" ? "Bought" : "Sold"} ${q} ${t}`, ok: true });
      setQty("");
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : "Trade failed", ok: false });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center gap-2 border-t border-terminal-border bg-terminal-panel px-3 py-2">
      <span className="text-[10px] font-semibold uppercase tracking-widest text-gray-500">
        Trade
      </span>
      <input
        value={ticker}
        onChange={(e) => setTicker(e.target.value)}
        placeholder={defaultTicker ?? "Ticker"}
        aria-label="Trade ticker"
        className="w-24 rounded border border-terminal-border bg-terminal-bg px-2 py-1.5 font-mono text-sm uppercase text-gray-100 outline-none focus:border-accent-blue"
      />
      <input
        value={qty}
        onChange={(e) => setQty(e.target.value)}
        placeholder="Qty"
        type="number"
        min="0"
        step="any"
        aria-label="Trade quantity"
        className="w-24 rounded border border-terminal-border bg-terminal-bg px-2 py-1.5 font-mono text-sm tabular-nums text-gray-100 outline-none focus:border-accent-blue"
      />
      <button
        onClick={() => execute("buy")}
        disabled={busy}
        data-testid="buy-btn"
        className="rounded bg-gain px-4 py-1.5 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-50"
      >
        BUY
      </button>
      <button
        onClick={() => execute("sell")}
        disabled={busy}
        data-testid="sell-btn"
        className="rounded bg-loss px-4 py-1.5 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-50"
      >
        SELL
      </button>
      {msg && (
        <span
          className={`font-mono text-xs ${msg.ok ? "text-gain" : "text-loss"}`}
          data-testid="trade-msg"
        >
          {msg.text}
        </span>
      )}
    </div>
  );
}
