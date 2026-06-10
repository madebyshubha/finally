"use client";

import type { Position } from "@/lib/types";
import { fmtMoney, fmtPct } from "@/lib/api";
import { PanelTitle } from "./Watchlist";

interface Props {
  positions: Position[];
  onSelect: (t: string) => void;
}

export default function PositionsTable({ positions, onSelect }: Props) {
  return (
    <div className="flex h-full flex-col">
      <PanelTitle>Positions</PanelTitle>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {positions.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs text-gray-600">
            No open positions
          </div>
        ) : (
          <table className="w-full font-mono text-xs">
            <thead className="sticky top-0 bg-terminal-panel text-[10px] uppercase tracking-wider text-gray-500">
              <tr>
                <th className="px-2 py-1.5 text-left font-medium">Sym</th>
                <th className="px-2 py-1.5 text-right font-medium">Qty</th>
                <th className="px-2 py-1.5 text-right font-medium">Avg</th>
                <th className="px-2 py-1.5 text-right font-medium">Last</th>
                <th className="px-2 py-1.5 text-right font-medium">Value</th>
                <th className="px-2 py-1.5 text-right font-medium">P&L</th>
                <th className="px-2 py-1.5 text-right font-medium">%</th>
              </tr>
            </thead>
            <tbody>
              {positions.map((p) => {
                const color = p.unrealized_pnl >= 0 ? "text-gain" : "text-loss";
                return (
                  <tr
                    key={p.ticker}
                    onClick={() => onSelect(p.ticker)}
                    data-testid={`pos-row-${p.ticker}`}
                    className="cursor-pointer border-b border-terminal-border/50 hover:bg-terminal-raised"
                  >
                    <td className="px-2 py-1.5 font-semibold text-gray-100">
                      {p.ticker}
                    </td>
                    <td className="px-2 py-1.5 text-right tabular-nums text-gray-300">
                      {fmtMoney(p.quantity, 2)}
                    </td>
                    <td className="px-2 py-1.5 text-right tabular-nums text-gray-300">
                      {fmtMoney(p.avg_cost)}
                    </td>
                    <td className="px-2 py-1.5 text-right tabular-nums text-gray-300">
                      {fmtMoney(p.current_price)}
                    </td>
                    <td className="px-2 py-1.5 text-right tabular-nums text-gray-300">
                      {fmtMoney(p.market_value)}
                    </td>
                    <td className={`px-2 py-1.5 text-right tabular-nums ${color}`}>
                      {p.unrealized_pnl >= 0 ? "+" : "-"}
                      {fmtMoney(Math.abs(p.unrealized_pnl))}
                    </td>
                    <td className={`px-2 py-1.5 text-right tabular-nums ${color}`}>
                      {fmtPct(p.pnl_percent)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
