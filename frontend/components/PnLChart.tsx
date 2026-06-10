"use client";

import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { HistoryPoint } from "@/lib/types";
import { fmtMoney } from "@/lib/api";
import { PanelTitle } from "./Watchlist";

interface Props {
  history: HistoryPoint[];
}

export default function PnLChart({ history }: Props) {
  const data = history.map((h) => ({
    t: new Date(h.recorded_at).getTime(),
    value: h.total_value,
  }));

  const first = data[0]?.value ?? 0;
  const last = data[data.length - 1]?.value ?? 0;
  const up = last >= first;
  const stroke = up ? "#26a69a" : "#ef5350";

  return (
    <div className="flex h-full flex-col">
      <PanelTitle>Portfolio Value</PanelTitle>
      <div className="min-h-0 flex-1 p-1" data-testid="pnl-chart">
        {data.length < 2 ? (
          <div className="flex h-full items-center justify-center text-xs text-gray-600">
            Accumulating history…
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 6, right: 6, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="pnlFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={stroke} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={stroke} stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="t"
                type="number"
                domain={["dataMin", "dataMax"]}
                hide
              />
              <YAxis
                domain={["auto", "auto"]}
                width={52}
                tick={{ fill: "#8b949e", fontSize: 10 }}
                tickFormatter={(v) => `$${fmtMoney(v, 0)}`}
              />
              <Tooltip
                contentStyle={{
                  background: "#161b26",
                  border: "1px solid #2a3142",
                  borderRadius: 6,
                  fontSize: 12,
                }}
                labelStyle={{ color: "#8b949e" }}
                labelFormatter={(t) => new Date(t as number).toLocaleTimeString()}
                formatter={(v) => [`$${fmtMoney(Number(v))}`, "Value"]}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke={stroke}
                strokeWidth={2}
                fill="url(#pnlFill)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
