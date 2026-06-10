"use client";

import type { ConnStatus } from "@/lib/usePriceStream";
import { fmtMoney, fmtPct } from "@/lib/api";

interface Props {
  totalValue: number;
  cash: number;
  pnl: number;
  pnlPct: number;
  status: ConnStatus;
}

const STATUS_META: Record<ConnStatus, { color: string; label: string }> = {
  connected: { color: "#26a69a", label: "LIVE" },
  connecting: { color: "#ecad0a", label: "CONNECTING" },
  disconnected: { color: "#ef5350", label: "OFFLINE" },
};

export default function Header({ totalValue, cash, pnl, pnlPct, status }: Props) {
  const meta = STATUS_META[status];
  const pnlColor = pnl >= 0 ? "text-gain" : "text-loss";

  return (
    <header className="flex items-center justify-between border-b border-terminal-border bg-terminal-panel px-4 py-2">
      <div className="flex items-baseline gap-2">
        <span className="font-mono text-xl font-bold tracking-tight text-accent-yellow">
          Fin<span className="text-accent-blue">Ally</span>
        </span>
        <span className="hidden text-[10px] uppercase tracking-widest text-gray-500 sm:inline">
          AI Trading Workstation
        </span>
      </div>

      <div className="flex items-center gap-6 font-mono text-sm tabular-nums">
        <Stat label="Total Value" value={`$${fmtMoney(totalValue)}`} />
        <Stat label="Cash" value={`$${fmtMoney(cash)}`} />
        <div className="flex flex-col items-end leading-tight">
          <span className="text-[10px] uppercase tracking-wider text-gray-500">
            Unrealized P&L
          </span>
          <span className={`${pnlColor} font-semibold`}>
            {pnl >= 0 ? "+" : "-"}${fmtMoney(Math.abs(pnl))} ({fmtPct(pnlPct)})
          </span>
        </div>

        <div className="flex items-center gap-2 rounded border border-terminal-border bg-terminal-raised px-2 py-1">
          <span
            className="inline-block h-2.5 w-2.5 rounded-full"
            style={{
              backgroundColor: meta.color,
              boxShadow: `0 0 6px ${meta.color}`,
            }}
            data-testid="conn-status"
            data-status={status}
          />
          <span className="text-[10px] font-semibold tracking-wider text-gray-400">
            {meta.label}
          </span>
        </div>
      </div>
    </header>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col items-end leading-tight">
      <span className="text-[10px] uppercase tracking-wider text-gray-500">
        {label}
      </span>
      <span className="font-semibold text-gray-100">{value}</span>
    </div>
  );
}
