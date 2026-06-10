"use client";

import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import type { HistoryPoint } from "@/lib/api";

interface PnLChartProps {
  history: HistoryPoint[];
}

export function PnLChart({ history }: PnLChartProps) {
  if (history.length < 2) {
    return (
      <div className="flex items-center justify-center h-full" style={{ color: "#484f58" }}>
        <span className="text-xs">Portfolio history accumulating…</span>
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
  const padding = (max - min) * 0.05 || 50;
  const isPositive = values[values.length - 1] >= values[0];
  const lineColor = isPositive ? "#3fb950" : "#f85149";
  const fillColor = isPositive ? "rgba(63,185,80,0.1)" : "rgba(248,81,73,0.1)";

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="pnlGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={lineColor} stopOpacity={0.15} />
            <stop offset="95%" stopColor={lineColor} stopOpacity={0} />
          </linearGradient>
        </defs>
        <XAxis dataKey="time" hide />
        <YAxis
          domain={[min - padding, max + padding]}
          width={65}
          tick={{ fill: "#8b949e", fontSize: 10 }}
          tickFormatter={(v) => `$${v.toFixed(0)}`}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: "#161b22",
            border: "1px solid #30363d",
            borderRadius: 4,
            color: "#c9d1d9",
            fontSize: 11,
          }}
          formatter={(v) => [`$${Number(v).toFixed(2)}`, "Portfolio Value"]}
        />
        <Area
          type="monotone"
          dataKey="value"
          stroke={lineColor}
          strokeWidth={1.5}
          fill="url(#pnlGrad)"
          isAnimationActive={false}
          dot={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
