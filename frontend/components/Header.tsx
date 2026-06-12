"use client";

import { useState, useEffect } from "react";
import type { ConnectionStatus } from "@/hooks/useMarketData";

interface HeaderProps {
  totalValue: number;
  cash: number;
  status: ConnectionStatus;
}

export function Header({ totalValue, cash, status }: HeaderProps) {
  const [time, setTime] = useState("");

  useEffect(() => {
    const tick = () =>
      setTime(new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const pnl = totalValue - 10000;
  const pnlSign = pnl >= 0 ? "+" : "";
  const pnlPct = ((pnl / 10000) * 100).toFixed(2);
  const pnlPositive = pnl >= 0;

  return (
    <header
      className="flex items-center justify-between px-5 py-0 shrink-0"
      style={{
        background: "linear-gradient(180deg, #111720 0%, #0d1117 100%)",
        borderBottom: "1px solid #21262d",
        boxShadow: "0 1px 0 rgba(56,189,248,0.05), 0 4px 16px rgba(0,0,0,0.4)",
        height: 48,
      }}
    >
      {/* Logo */}
      <div className="flex items-center gap-4">
        <div className="logo-glow flex items-center gap-1">
          <span
            className="font-bold tracking-widest"
            style={{
              fontSize: 18,
              background: "linear-gradient(135deg, #f0b429 0%, #ffd700 50%, #f59e0b 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              letterSpacing: "0.12em",
              fontFamily: "'Inter', sans-serif",
            }}
          >
            FIN
          </span>
          <span
            className="font-bold tracking-widest"
            style={{
              fontSize: 18,
              background: "linear-gradient(135deg, #38bdf8 0%, #818cf8 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              letterSpacing: "0.12em",
              fontFamily: "'Inter', sans-serif",
            }}
          >
            ALLY
          </span>
        </div>

        <div style={{ width: 1, height: 20, background: "linear-gradient(180deg, transparent, #30363d, transparent)" }} />

        <div className="flex items-center gap-2">
          <span
            style={{
              fontSize: 9,
              letterSpacing: "0.2em",
              color: "#38bdf8",
              textTransform: "uppercase",
              fontWeight: 600,
              opacity: 0.8,
            }}
          >
            AI Trading Workstation
          </span>
        </div>

        {/* Live clock */}
        <div
          style={{
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 11,
            color: "#6e7681",
            letterSpacing: "0.05em",
          }}
        >
          {time}
        </div>
      </div>

      {/* Stats */}
      <div className="flex items-center gap-6">

        {/* Portfolio Value */}
        <div className="text-right">
          <div style={{ fontSize: 9, letterSpacing: "0.15em", color: "#6e7681", textTransform: "uppercase", marginBottom: 1 }}>
            Portfolio
          </div>
          <div
            className="count-up"
            style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 14, fontWeight: 600, color: "#e2e8f0", letterSpacing: "-0.02em" }}
          >
            ${totalValue.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>

        {/* P&L Badge */}
        <div
          style={{
            padding: "3px 8px",
            borderRadius: 6,
            background: pnlPositive ? "rgba(34,197,94,0.12)" : "rgba(239,68,68,0.12)",
            border: `1px solid ${pnlPositive ? "rgba(34,197,94,0.3)" : "rgba(239,68,68,0.3)"}`,
            boxShadow: pnlPositive ? "0 0 8px rgba(34,197,94,0.15)" : "0 0 8px rgba(239,68,68,0.15)",
          }}
        >
          <div style={{ fontSize: 9, color: pnlPositive ? "#22c55e" : "#ef4444", letterSpacing: "0.1em", textTransform: "uppercase" }}>P&L</div>
          <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, fontWeight: 700, color: pnlPositive ? "#22c55e" : "#ef4444" }}>
            {pnlSign}${Math.abs(pnl).toFixed(2)}
            <span style={{ fontSize: 10, marginLeft: 4, opacity: 0.8 }}>({pnlSign}{pnlPct}%)</span>
          </div>
        </div>

        {/* Cash */}
        <div className="text-right">
          <div style={{ fontSize: 9, letterSpacing: "0.15em", color: "#6e7681", textTransform: "uppercase", marginBottom: 1 }}>Cash</div>
          <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 13, color: "#c9d1d9" }}>
            ${cash.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>

        {/* Status */}
        <div className="flex items-center gap-2">
          <div className="status-dot" style={{ width: 8, height: 8 }}>
            <div
              style={{
                width: 8, height: 8, borderRadius: "50%",
                background: status === "connected" ? "#22c55e" : status === "reconnecting" ? "#f0b429" : "#ef4444",
                boxShadow: status === "connected"
                  ? "0 0 6px #22c55e, 0 0 12px rgba(34,197,94,0.5)"
                  : status === "reconnecting"
                  ? "0 0 6px #f0b429"
                  : "0 0 6px #ef4444",
              }}
            />
            {status === "connected" && (
              <div
                style={{
                  position: "absolute",
                  inset: 0, borderRadius: "50%",
                  background: "#22c55e",
                  animation: "pulse-ring 2s ease-out infinite",
                }}
              />
            )}
          </div>
          <span style={{ fontSize: 10, color: "#6e7681", textTransform: "uppercase", letterSpacing: "0.1em" }}>{status}</span>
        </div>
      </div>
    </header>
  );
}
