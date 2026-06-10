"use client";

import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

interface MainChartProps {
  ticker: string | null;
  priceHistory: number[];
}

export function MainChart({ ticker, priceHistory }: MainChartProps) {
  const data = priceHistory.map((price, i) => ({ i, price }));

  if (!ticker) {
    return (
      <div className="flex items-center justify-center h-full" style={{ color: "#484f58" }}>
        <span className="text-sm">Select a ticker to view chart</span>
      </div>
    );
  }

  const min = Math.min(...priceHistory);
  const max = Math.max(...priceHistory);
  const padding = (max - min) * 0.1 || 1;

  return (
    <div className="h-full flex flex-col">
      <div
        className="px-3 py-2 text-xs font-semibold"
        style={{ color: "#ecad0a", borderBottom: "1px solid #30363d" }}
      >
        {ticker}
        {priceHistory.length > 0 && (
          <span style={{ color: "#c9d1d9" }} className="ml-3 font-mono">
            ${priceHistory[priceHistory.length - 1]?.toFixed(2)}
          </span>
        )}
      </div>
      <div className="flex-1 p-2">
        {priceHistory.length < 2 ? (
          <div className="flex items-center justify-center h-full" style={{ color: "#484f58" }}>
            <span className="text-xs">Waiting for price data…</span>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#21262d" />
              <XAxis dataKey="i" hide />
              <YAxis
                domain={[min - padding, max + padding]}
                width={60}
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
                formatter={(value) => [`$${Number(value).toFixed(2)}`, ticker]}
                labelFormatter={() => ""}
              />
              <Line
                type="monotone"
                dataKey="price"
                stroke="#209dd7"
                strokeWidth={1.5}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
