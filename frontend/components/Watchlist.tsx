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
  tickers, prices, priceHistory, flashState, selectedTicker,
  onSelectTicker, onAddTicker, onRemoveTicker,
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
    <div
      className="flex flex-col h-full"
      style={{ borderRight: "1px solid #21262d", background: "linear-gradient(180deg, #0d1117 0%, #080c12 100%)" }}
    >
      {/* Header */}
      <div
        style={{
          padding: "10px 12px 8px",
          borderBottom: "1px solid #21262d",
          background: "linear-gradient(180deg, #111720 0%, #0d1117 100%)",
          display: "flex",
          alignItems: "center",
          gap: 6,
        }}
      >
        <span style={{ color: "#38bdf8", fontSize: 10, opacity: 0.7 }}>◈</span>
        <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.2em", color: "#38bdf8", textTransform: "uppercase" }}>
          Watchlist
        </span>
        <span
          style={{
            marginLeft: "auto",
            fontSize: 9,
            padding: "1px 5px",
            borderRadius: 4,
            background: "rgba(56,189,248,0.1)",
            color: "#38bdf8",
            border: "1px solid rgba(56,189,248,0.2)",
          }}
        >
          {tickers.length}
        </span>
      </div>

      {/* Ticker rows */}
      <div className="flex-1 overflow-y-auto">
        {tickers.map((ticker) => {
          const update = prices[ticker];
          const history = priceHistory[ticker] || [];
          const flash = flashState[ticker];
          const isSelected = selectedTicker === ticker;

          const price = update?.price;
          const chgPct = update?.change_percent;
          const dir = update?.direction || "flat";

          const flashStyle = flash === "up"
            ? { backgroundColor: "rgba(34,197,94,0.25)", boxShadow: "inset 0 0 8px rgba(34,197,94,0.1)" }
            : flash === "down"
            ? { backgroundColor: "rgba(239,68,68,0.25)", boxShadow: "inset 0 0 8px rgba(239,68,68,0.1)" }
            : {};

          const pctColor = dir === "up" ? "#22c55e" : dir === "down" ? "#ef4444" : "#6e7681";

          return (
            <div
              key={ticker}
              onClick={() => onSelectTicker(ticker)}
              className="group"
              style={{
                padding: "8px 12px",
                borderBottom: "1px solid #141920",
                cursor: "pointer",
                position: "relative",
                transition: "background 0.15s",
                background: isSelected
                  ? "linear-gradient(90deg, rgba(56,189,248,0.06) 0%, rgba(17,23,32,0.4) 100%)"
                  : "transparent",
                ...flashStyle,
              }}
              onMouseEnter={(e) => {
                if (!isSelected) (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.02)";
              }}
              onMouseLeave={(e) => {
                if (!isSelected) (e.currentTarget as HTMLElement).style.background = "transparent";
              }}
            >
              {/* Selected indicator bar */}
              {isSelected && (
                <div
                  style={{
                    position: "absolute",
                    left: 0, top: 0, bottom: 0, width: 2,
                    background: "linear-gradient(180deg, #38bdf8, #818cf8)",
                    boxShadow: "0 0 6px rgba(56,189,248,0.6)",
                    borderRadius: "0 2px 2px 0",
                  }}
                />
              )}

              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span
                      style={{
                        fontFamily: "'JetBrains Mono', monospace",
                        fontWeight: 700,
                        fontSize: 12,
                        color: isSelected ? "#38bdf8" : "#e2e8f0",
                        letterSpacing: "0.03em",
                        textShadow: isSelected ? "0 0 8px rgba(56,189,248,0.4)" : "none",
                      }}
                    >
                      {ticker}
                    </span>
                    <span
                      style={{
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: 12,
                        fontWeight: 600,
                        color: "#e2e8f0",
                      }}
                    >
                      {price != null ? `$${price.toFixed(2)}` : "—"}
                    </span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 3 }}>
                    <span
                      style={{
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: 10,
                        fontWeight: 600,
                        color: pctColor,
                        textShadow: dir !== "flat" ? `0 0 6px ${pctColor}66` : "none",
                      }}
                    >
                      {chgPct != null ? `${chgPct >= 0 ? "+" : ""}${chgPct.toFixed(2)}%` : ""}
                    </span>
                    <Sparkline data={history} width={60} height={18} />
                  </div>
                </div>

                {/* Remove button */}
                <button
                  onClick={(e) => { e.stopPropagation(); onRemoveTicker(ticker); }}
                  style={{
                    opacity: 0,
                    fontSize: 14,
                    color: "#ef4444",
                    background: "rgba(239,68,68,0.1)",
                    border: "1px solid rgba(239,68,68,0.2)",
                    borderRadius: 4,
                    width: 20,
                    height: 20,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    transition: "opacity 0.15s",
                    flexShrink: 0,
                    lineHeight: 1,
                    padding: 0,
                  }}
                  className="group-hover:opacity-100"
                  title={`Remove ${ticker}`}
                >
                  ×
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add ticker */}
      <div
        style={{
          padding: "10px 10px",
          borderTop: "1px solid #21262d",
          background: "rgba(8,12,18,0.6)",
        }}
      >
        <div style={{ display: "flex", gap: 6 }}>
          <input
            value={addInput}
            onChange={(e) => setAddInput(e.target.value.toUpperCase())}
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            placeholder="Add ticker…"
            maxLength={5}
            style={{
              flex: 1,
              padding: "6px 10px",
              borderRadius: 7,
              fontSize: 11,
              fontFamily: "'JetBrains Mono', monospace",
              background: "rgba(8,12,18,0.8)",
              border: "1px solid #21262d",
              color: "#e2e8f0",
              outline: "none",
              transition: "border-color 0.2s, box-shadow 0.2s",
            }}
            onFocus={(e) => {
              e.target.style.borderColor = "rgba(56,189,248,0.4)";
              e.target.style.boxShadow = "0 0 0 3px rgba(56,189,248,0.08)";
            }}
            onBlur={(e) => {
              e.target.style.borderColor = "#21262d";
              e.target.style.boxShadow = "none";
            }}
          />
          <button
            onClick={handleAdd}
            disabled={adding || !addInput.trim()}
            style={{
              padding: "6px 10px",
              borderRadius: 7,
              fontSize: 13,
              fontWeight: 700,
              border: "none",
              cursor: adding || !addInput.trim() ? "not-allowed" : "pointer",
              opacity: adding || !addInput.trim() ? 0.4 : 1,
              background: "linear-gradient(135deg, #0e7490, #38bdf8)",
              color: "#fff",
              boxShadow: adding || !addInput.trim() ? "none" : "0 0 8px rgba(56,189,248,0.3)",
              transition: "all 0.2s",
            }}
          >
            +
          </button>
        </div>
      </div>
    </div>
  );
}
