"use client";

import type { Position } from "@/lib/api";

interface PositionsTableProps {
  positions: Position[];
}

export function PositionsTable({ positions }: PositionsTableProps) {
  if (positions.length === 0) {
    return (
      <div className="flex items-center justify-center py-6" style={{ color: "#484f58" }}>
        <span className="text-xs">No open positions</span>
      </div>
    );
  }

  return (
    <table className="w-full text-xs font-mono" style={{ borderCollapse: "collapse" }}>
      <thead>
        <tr style={{ color: "#8b949e", borderBottom: "1px solid #21262d" }}>
          <th className="text-left px-3 py-2 font-medium">Ticker</th>
          <th className="text-right px-2 py-2 font-medium">Qty</th>
          <th className="text-right px-2 py-2 font-medium">Avg Cost</th>
          <th className="text-right px-2 py-2 font-medium">Price</th>
          <th className="text-right px-2 py-2 font-medium">Mkt Value</th>
          <th className="text-right px-3 py-2 font-medium">P&L</th>
        </tr>
      </thead>
      <tbody>
        {positions.map((p) => {
          const pnlColor = p.unrealized_pnl >= 0 ? "#3fb950" : "#f85149";
          const sign = p.unrealized_pnl >= 0 ? "+" : "";
          return (
            <tr
              key={p.ticker}
              style={{ borderBottom: "1px solid #21262d" }}
              className="hover:bg-[#1c2128] transition-colors"
            >
              <td className="px-3 py-2 font-semibold" style={{ color: "#c9d1d9" }}>{p.ticker}</td>
              <td className="px-2 py-2 text-right" style={{ color: "#c9d1d9" }}>{p.quantity.toFixed(0)}</td>
              <td className="px-2 py-2 text-right" style={{ color: "#8b949e" }}>${p.avg_cost.toFixed(2)}</td>
              <td className="px-2 py-2 text-right" style={{ color: "#c9d1d9" }}>${p.current_price.toFixed(2)}</td>
              <td className="px-2 py-2 text-right" style={{ color: "#c9d1d9" }}>${p.market_value.toFixed(2)}</td>
              <td className="px-3 py-2 text-right font-semibold" style={{ color: pnlColor }}>
                {sign}${Math.abs(p.unrealized_pnl).toFixed(2)}
                <span className="ml-1 text-xs" style={{ opacity: 0.8 }}>
                  ({sign}{p.pnl_pct.toFixed(1)}%)
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
