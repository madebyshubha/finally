"use client";

import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";
import type { HistoryPoint } from "@/lib/api";

interface PnLChartProps {
  history: HistoryPoint[];
}

export function PnLChart({ history }: PnLChartProps) {
  if (history.length < 2) {
    return (
      <div className="flex items-center justify-center h-full" style={{ color: "#6e7681" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 24, marginBottom: 6, opacity: 0.3 }}>📈</div>
          <span style={{ fontSize: 11, letterSpacing: "0.05em" }}>Portfolio history accumulating…</span>
        </div>
      </div>
    );
  }

  const data = history.map((h) => ({
    value: h.total_value,
    time: new Date(h.recorded_at).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    }),
  }));

  const values = data.map((d) => d.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const padding = (max - min) * 0.08 || 50;
  const isPositive = values[values.length - 1] >= values[0];
  const lineColor = isPositive ? "#22c55e" : "#ef4444";
  const baseline = 10000;

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="pnlGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={lineColor} stopOpacity={0.25} />
            <stop offset="100%" stopColor={lineColor} stopOpacity={0} />
          </linearGradient>
          <filter id="pnlGlow">
            <feGaussianBlur stdDeviation="1.5" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <XAxis dataKey="time" hide />
        <YAxis
          domain={[min - padding, max + padding]}
          width={65}
          tick={{ fill: "#6e7681", fontSize: 10, fontFamily: "'JetBrains Mono', monospace" }}
          tickFormatter={(v) => `$${v.toFixed(0)}`}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: "rgba(17,23,32,0.95)",
            border: "1px solid rgba(56,189,248,0.2)",
            borderRadius: 8,
            color: "#c9d1d9",
            fontSize: 11,
            boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
            fontFamily: "'JetBrains Mono', monospace",
          }}
          formatter={(v) => [`$${Number(v).toFixed(2)}`, "Portfolio Value"]}
          cursor={{ stroke: "rgba(56,189,248,0.3)", strokeWidth: 1 }}
        />
        <ReferenceLine
          y={baseline}
          stroke="rgba(255,255,255,0.1)"
          strokeDasharray="6 3"
        />
        <Area
          type="monotone"
          dataKey="value"
          stroke={lineColor}
          strokeWidth={2}
          fill="url(#pnlGrad)"
          isAnimationActive={false}
          dot={false}
          filter="url(#pnlGlow)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
