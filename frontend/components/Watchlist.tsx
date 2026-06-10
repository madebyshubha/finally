"use client";

import { useState } from "react";
import type { PriceUpdate } from "@/lib/api";
import { Sparkline } from "./Sparkline";

interface WatchlistProps {
  tickers: string[];
  prices: Record<string, PriceUpdate>;
  priceHistory: Record<string, number[]>;
  flashState: Record<string, "up" | "down" | null>;
  selectedTicker: string | null;
  onSelectTicker: (ticker: string) => void;
  onAddTicker: (ticker: string) => Promise<void>;
  onRemoveTicker: (ticker: string) => Promise<void>;
}

export function Watchlist({
  tickers,
  prices,
  priceHistory,
  flashState,
  selectedTicker,
  onSelectTicker,
  onAddTicker,
  onRemoveTicker,
}: WatchlistProps) {
  const [addInput, setAddInput] = useState("");
  const [adding, setAdding] = useState(false);

  const handleAdd = async () => {
    const ticker = addInput.trim().toUpperCase();
    if (!ticker) return;
    setAdding(true);
    try {
      await onAddTicker(ticker);
      setAddInput("");
    } catch (e: any) {
      alert(e.message || "Failed to add ticker");
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="flex flex-col h-full" style={{ borderRight: "1px solid #30363d" }}>
      <div
        className="px-3 py-2 text-xs font-semibold uppercase tracking-widest"
        style={{ color: "#8b949e", borderBottom: "1px solid #30363d", backgroundColor: "#161b22" }}
      >
        Watchlist
      </div>

      <div className="flex-1 overflow-y-auto">
        {tickers.map((ticker) => {
          const update = prices[ticker];
          const history = priceHistory[ticker] || [];
          const flash = flashState[ticker];
          const isSelected = selectedTicker === ticker;

          const price = update?.price;
          const chgPct = update?.change_percent;
          const dir = update?.direction || "flat";

          const flashClass = flash === "up" ? "flash-up" : flash === "down" ? "flash-down" : "";
          const pctColor = dir === "up" ? "text-green-400" : dir === "down" ? "text-red-400" : "";

          return (
            <div
              key={ticker}
              onClick={() => onSelectTicker(ticker)}
              className={`group flex items-center gap-2 px-3 py-2 cursor-pointer ${flashClass}`}
              style={{
                borderBottom: "1px solid #21262d",
                backgroundColor: isSelected ? "#1c2128" : "transparent",
              }}
            >
              {/* Ticker + price */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span
                    className="font-mono font-semibold text-xs"
                    style={{ color: isSelected ? "#ecad0a" : "#c9d1d9" }}
                  >
                    {ticker}
                  </span>
                  <span className="font-mono text-xs" style={{ color: "#c9d1d9" }}>
                    {price != null ? `$${price.toFixed(2)}` : "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between mt-0.5">
                  <span className={`text-xs font-mono ${pctColor}`}>
                    {chgPct != null ? `${chgPct >= 0 ? "+" : ""}${chgPct.toFixed(2)}%` : ""}
                  </span>
                  <Sparkline data={history} width={60} height={18} />
                </div>
              </div>
              {/* Remove button (shown on hover) */}
              <button
                onClick={(e) => { e.stopPropagation(); onRemoveTicker(ticker); }}
                className="opacity-0 group-hover:opacity-100 text-xs px-1 rounded transition-opacity"
                style={{ color: "#f85149", backgroundColor: "transparent" }}
                title={`Remove ${ticker}`}
              >
                ×
              </button>
            </div>
          );
        })}
      </div>

      {/* Add ticker input */}
      <div className="p-2" style={{ borderTop: "1px solid #30363d" }}>
        <div className="flex gap-1">
          <input
            value={addInput}
            onChange={(e) => setAddInput(e.target.value.toUpperCase())}
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            placeholder="Add ticker…"
            maxLength={5}
            className="flex-1 px-2 py-1 rounded text-xs font-mono outline-none"
            style={{
              backgroundColor: "#0d1117",
              border: "1px solid #30363d",
              color: "#c9d1d9",
            }}
          />
          <button
            onClick={handleAdd}
            disabled={adding || !addInput.trim()}
            className="px-2 py-1 rounded text-xs font-semibold disabled:opacity-40"
            style={{ backgroundColor: "#209dd7", color: "#0d1117" }}
          >
            +
          </button>
        </div>
      </div>
    </div>
  );
}
