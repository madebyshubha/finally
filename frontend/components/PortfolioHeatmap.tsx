"use client";

import { Treemap, ResponsiveContainer, Tooltip } from "recharts";
import type { Position } from "@/lib/api";

interface HeatmapProps {
  positions: Position[];
}

function getColor(pnlPct: number): string {
  if (pnlPct > 5) return "#2ea043";
  if (pnlPct > 2) return "#3fb950";
  if (pnlPct > 0) return "#56d364";
  if (pnlPct > -2) return "#f85149";
  if (pnlPct > -5) return "#da3633";
  return "#b62324";
}

function CustomContent(props: any) {
  const { x, y, width, height, name, pnlPct } = props;
  // Guard: recharts v3 passes undefined props for root/parent nodes during Treemap layout
  if (x == null || y == null || width == null || height == null || name == null || pnlPct == null) return null;
  if (width < 40 || height < 30) return null;
  return (
    <g>
      <rect
        x={x + 1}
        y={y + 1}
        width={width - 2}
        height={height - 2}
        style={{ fill: getColor(pnlPct), stroke: "#0d1117", strokeWidth: 2 }}
        rx={3}
      />
      {height > 40 && (
        <>
          <text
            x={x + width / 2}
            y={y + height / 2 - 6}
            textAnchor="middle"
            fill="#ffffff"
            fontSize={Math.min(14, width / 4)}
            fontFamily="monospace"
            fontWeight="bold"
          >
            {name}
          </text>
          <text
            x={x + width / 2}
            y={y + height / 2 + 8}
            textAnchor="middle"
            fill="rgba(255,255,255,0.8)"
            fontSize={Math.min(11, width / 5)}
            fontFamily="monospace"
          >
            {pnlPct >= 0 ? "+" : ""}{pnlPct.toFixed(1)}%
          </text>
        </>
      )}
    </g>
  );
}

export function PortfolioHeatmap({ positions }: HeatmapProps) {
  if (positions.length === 0) {
    return (
      <div className="flex items-center justify-center h-full" style={{ color: "#484f58" }}>
        <span className="text-xs">No positions — buy some shares to see the heatmap</span>
      </div>
    );
  }

  const data = positions.map((p) => ({
    name: p.ticker,
    size: p.market_value,
    pnlPct: p.pnl_pct,
    price: p.current_price,
    pnl: p.unrealized_pnl,
  }));

  return (
    <ResponsiveContainer width="100%" height="100%">
      <Treemap
        data={data}
        dataKey="size"
        content={<CustomContent />}
        isAnimationActive={false}
      >
        <Tooltip
          contentStyle={{
            backgroundColor: "#161b22",
            border: "1px solid #30363d",
            borderRadius: 4,
            color: "#c9d1d9",
            fontSize: 11,
          }}
          formatter={(_: any, __: any, props: any) => {
            // Guard: props.payload can be undefined in recharts v3 Treemap tooltip
            if (!props?.payload) return ["", ""];
            const { name, pnlPct, pnl, size } = props.payload;
            if (size == null || pnl == null || pnlPct == null || name == null) return ["", ""];
            return [
              `$${size.toFixed(2)} | P&L: ${pnl >= 0 ? "+" : ""}$${pnl.toFixed(2)} (${pnlPct.toFixed(1)}%)`,
              name,
            ];
          }}
        />
      </Treemap>
    </ResponsiveContainer>
  );
}
