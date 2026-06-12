"use client";

import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine } from "recharts";

interface MainChartProps {
  ticker: string | null;
  priceHistory: number[];
}

export function MainChart({ ticker, priceHistory }: MainChartProps) {
  const data = priceHistory.map((price, i) => ({ i, price }));

  if (!ticker) {
    return (
      <div
        className="flex items-center justify-center h-full"
        style={{ color: "#21262d", background: "transparent" }}
      >
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 32, marginBottom: 8, opacity: 0.3 }}>◈</div>
          <span style={{ fontSize: 12, color: "#6e7681", letterSpacing: "0.05em" }}>Select a ticker to view chart</span>
        </div>
      </div>
    );
  }

  const min = priceHistory.length > 0 ? Math.min(...priceHistory) : 0;
  const max = priceHistory.length > 0 ? Math.max(...priceHistory) : 0;
  const padding = (max - min) * 0.1 || 1;
  const isUp = priceHistory.length >= 2 && priceHistory[priceHistory.length - 1] >= priceHistory[0];
  const lineColor = isUp ? "#22c55e" : "#ef4444";
  const firstPrice = priceHistory[0];

  return (
    <div className="h-full flex flex-col" style={{ background: "transparent" }}>
      {/* Chart header */}
      <div
        style={{
          padding: "8px 16px",
          borderBottom: "1px solid #21262d",
          display: "flex",
          alignItems: "center",
          gap: 12,
          background: "linear-gradient(180deg, rgba(17,23,32,0.8) 0%, transparent 100%)",
        }}
      >
        <span
          style={{
            fontFamily: "'JetBrains Mono', monospace",
            fontWeight: 800,
            fontSize: 15,
            background: "linear-gradient(135deg, #f0b429, #ffd700)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            letterSpacing: "0.05em",
            textShadow: "none",
            filter: "drop-shadow(0 0 6px rgba(240,180,41,0.4))",
          }}
        >
          {ticker}
        </span>
        {priceHistory.length > 0 && (
          <>
            <span
              style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 18,
                fontWeight: 700,
                color: "#e2e8f0",
                letterSpacing: "-0.02em",
              }}
            >
              ${priceHistory[priceHistory.length - 1]?.toFixed(2)}
            </span>
            {priceHistory.length >= 2 && (
              <span
                style={{
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 12,
                  fontWeight: 600,
                  color: lineColor,
                  textShadow: `0 0 6px ${lineColor}66`,
                  padding: "2px 7px",
                  borderRadius: 5,
                  background: isUp ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)",
                  border: `1px solid ${isUp ? "rgba(34,197,94,0.25)" : "rgba(239,68,68,0.25)"}`,
                }}
              >
                {isUp ? "▲" : "▼"} {Math.abs(((priceHistory[priceHistory.length - 1] - priceHistory[0]) / priceHistory[0]) * 100).toFixed(2)}%
              </span>
            )}
            <span style={{ fontSize: 9, color: "#6e7681", letterSpacing: "0.1em", textTransform: "uppercase", marginLeft: 4 }}>
              Live
            </span>
          </>
        )}
      </div>

      {/* Chart */}
      <div className="flex-1 p-2">
        {priceHistory.length < 2 ? (
          <div className="flex items-center justify-center h-full" style={{ color: "#6e7681" }}>
            <span style={{ fontSize: 11, letterSpacing: "0.05em" }}>Waiting for price data…</span>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 6, right: 10, left: 0, bottom: 4 }}>
              <defs>
                <linearGradient id="lineGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={lineColor} stopOpacity={0.2} />
                  <stop offset="100%" stopColor={lineColor} stopOpacity={0} />
                </linearGradient>
                <filter id="glow">
                  <feGaussianBlur stdDeviation="2" result="coloredBlur" />
                  <feMerge>
                    <feMergeNode in="coloredBlur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              <CartesianGrid strokeDasharray="4 4" stroke="rgba(255,255,255,0.03)" vertical={false} />
              <XAxis dataKey="i" hide />
              <YAxis
                domain={[min - padding, max + padding]}
                width={62}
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
                  boxShadow: "0 8px 24px rgba(0,0,0,0.4), 0 0 0 1px rgba(56,189,248,0.05)",
                  fontFamily: "'JetBrains Mono', monospace",
                }}
                formatter={(value) => [`$${Number(value).toFixed(2)}`, ticker]}
                labelFormatter={() => ""}
                cursor={{ stroke: "rgba(56,189,248,0.3)", strokeWidth: 1 }}
              />
              {firstPrice && (
                <ReferenceLine
                  y={firstPrice}
                  stroke="rgba(255,255,255,0.08)"
                  strokeDasharray="4 4"
                />
              )}
              <Line
                type="monotone"
                dataKey="price"
                stroke={lineColor}
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
                filter="url(#glow)"
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
