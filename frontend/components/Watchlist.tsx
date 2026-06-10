"use client";

import { useState } from "react";
import type { PriceMap } from "@/lib/types";
import { fmtMoney, fmtPct } from "@/lib/api";
import Sparkline from "./Sparkline";

interface Props {
  tickers: string[];
  prices: PriceMap;
  selected: string | null;
  getSparkline: (t: string) => number[];
  onSelect: (t: string) => void;
  onAdd: (t: string) => Promise<void>;
  onRemove: (t: string) => Promise<void>;
}

export default function Watchlist({
  tickers,
  prices,
  selected,
  getSparkline,
  onSelect,
  onAdd,
  onRemove,
}: Props) {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const t = input.trim().toUpperCase();
    if (!t) return;
    setBusy(true);
    setError(null);
    try {
      await onAdd(t);
      setInput("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to add ticker");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <PanelTitle>Watchlist</PanelTitle>

      <div className="flex-1 overflow-y-auto">
        <table className="w-full font-mono text-xs">
          <thead className="sticky top-0 bg-terminal-panel text-[10px] uppercase tracking-wider text-gray-500">
            <tr>
              <th className="px-2 py-1.5 text-left font-medium">Sym</th>
              <th className="px-2 py-1.5 text-right font-medium">Last</th>
              <th className="px-2 py-1.5 text-right font-medium">Chg%</th>
              <th className="px-2 py-1.5 text-center font-medium">Trend</th>
              <th className="w-6" />
            </tr>
          </thead>
          <tbody>
            {tickers.map((ticker) => {
              const pd = prices[ticker];
              const dir = pd?.direction ?? "flat";
              const isSel = selected === ticker;
              const flashClass =
                dir === "up"
                  ? "animate-flash-up"
                  : dir === "down"
                    ? "animate-flash-down"
                    : "";
              const pctColor =
                (pd?.change_percent ?? 0) > 0
                  ? "text-gain"
                  : (pd?.change_percent ?? 0) < 0
                    ? "text-loss"
                    : "text-gray-400";
              return (
                <tr
                  key={ticker}
                  onClick={() => onSelect(ticker)}
                  data-testid={`watch-row-${ticker}`}
                  className={`group cursor-pointer border-b border-terminal-border/50 ${
                    isSel ? "bg-accent-blue/10" : "hover:bg-terminal-raised"
                  }`}
                >
                  <td className="px-2 py-1.5 font-semibold text-gray-100">
                    {ticker}
                  </td>
                  <td
                    key={`${ticker}-${pd?.timestamp ?? 0}`}
                    className={`px-2 py-1.5 text-right tabular-nums text-gray-200 ${flashClass}`}
                  >
                    {pd ? fmtMoney(pd.price) : "—"}
                  </td>
                  <td className={`px-2 py-1.5 text-right tabular-nums ${pctColor}`}>
                    {pd ? fmtPct(pd.change_percent) : "—"}
                  </td>
                  <td className="px-2 py-1.5">
                    <div className="flex justify-center">
                      <Sparkline data={getSparkline(ticker)} color="auto" />
                    </div>
                  </td>
                  <td className="pr-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        void onRemove(ticker);
                      }}
                      aria-label={`Remove ${ticker}`}
                      className="text-gray-600 opacity-0 transition hover:text-loss group-hover:opacity-100"
                    >
                      ×
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="border-t border-terminal-border p-2">
        {error && <div className="mb-1 text-[10px] text-loss">{error}</div>}
        <div className="flex gap-1">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder="Add ticker…"
            aria-label="Add ticker"
            className="min-w-0 flex-1 rounded border border-terminal-border bg-terminal-bg px-2 py-1 font-mono text-xs uppercase text-gray-100 outline-none focus:border-accent-blue"
          />
          <button
            onClick={submit}
            disabled={busy}
            className="rounded bg-accent-blue px-3 py-1 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
          >
            Add
          </button>
        </div>
      </div>
    </div>
  );
}

export function PanelTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="border-b border-terminal-border px-3 py-2 text-[11px] font-semibold uppercase tracking-widest text-gray-400">
      {children}
    </div>
  );
}
