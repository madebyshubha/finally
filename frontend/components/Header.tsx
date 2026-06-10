"use client";

import type { ConnectionStatus } from "@/hooks/useMarketData";

interface HeaderProps {
  totalValue: number;
  cash: number;
  status: ConnectionStatus;
}

export function Header({ totalValue, cash, status }: HeaderProps) {
  const statusColor =
    status === "connected"
      ? "bg-green-500"
      : status === "reconnecting"
      ? "bg-yellow-400"
      : "bg-red-500";

  const pnl = totalValue - 10000;
  const pnlSign = pnl >= 0 ? "+" : "";
  const pnlColor = pnl >= 0 ? "text-green-400" : "text-red-400";

  return (
    <header
      style={{ backgroundColor: "#161b22", borderBottom: "1px solid #30363d" }}
      className="flex items-center justify-between px-4 py-2 shrink-0"
    >
      <div className="flex items-center gap-3">
        <span style={{ color: "#ecad0a" }} className="font-bold text-base tracking-wider">
          FIN<span style={{ color: "#209dd7" }}>ALLY</span>
        </span>
        <span style={{ color: "#30363d" }}>│</span>
        <span style={{ color: "#8b949e" }} className="text-xs">AI Trading Workstation</span>
      </div>

      <div className="flex items-center gap-6">
        <div className="text-right">
          <div style={{ color: "#8b949e" }} className="text-xs uppercase tracking-wide">Portfolio</div>
          <div className="text-sm font-mono font-semibold" style={{ color: "#c9d1d9" }}>
            ${totalValue.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            <span className={`ml-2 text-xs ${pnlColor}`}>
              {pnlSign}${Math.abs(pnl).toFixed(2)}
            </span>
          </div>
        </div>
        <div className="text-right">
          <div style={{ color: "#8b949e" }} className="text-xs uppercase tracking-wide">Cash</div>
          <div className="text-sm font-mono" style={{ color: "#c9d1d9" }}>
            ${cash.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${statusColor}`} />
          <span style={{ color: "#8b949e" }} className="text-xs capitalize">{status}</span>
        </div>
      </div>
    </header>
  );
}
