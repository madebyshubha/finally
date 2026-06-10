"use client";

import { ResponsiveContainer, Treemap } from "recharts";
import type { Position } from "@/lib/types";
import { fmtPct } from "@/lib/api";
import { PanelTitle } from "./Watchlist";

interface Props {
  positions: Position[];
}

interface Node {
  name: string;
  size: number;
  pnlPercent: number;
  [key: string]: string | number;
}

function pnlColor(pct: number): string {
  const clamped = Math.max(-5, Math.min(5, pct)) / 5;
  if (clamped >= 0) {
    const a = 0.25 + clamped * 0.55;
    return `rgba(38, 166, 154, ${a.toFixed(2)})`;
  }
  const a = 0.25 + Math.abs(clamped) * 0.55;
  return `rgba(239, 83, 80, ${a.toFixed(2)})`;
}

interface CellProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  name?: string;
  pnlPercent?: number;
}

function Cell(props: CellProps) {
  const { x = 0, y = 0, width = 0, height = 0, name, pnlPercent = 0 } = props;
  if (width <= 0 || height <= 0) return null;
  const showText = width > 44 && height > 28;
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        fill={pnlColor(pnlPercent)}
        stroke="#0d1117"
        strokeWidth={2}
      />
      {showText && (
        <>
          <text
            x={x + width / 2}
            y={y + height / 2 - 4}
            textAnchor="middle"
            fill="#fff"
            fontSize={12}
            fontWeight={700}
            fontFamily="var(--font-geist-mono), monospace"
          >
            {name}
          </text>
          <text
            x={x + width / 2}
            y={y + height / 2 + 11}
            textAnchor="middle"
            fill="rgba(255,255,255,0.85)"
            fontSize={10}
            fontFamily="var(--font-geist-mono), monospace"
          >
            {fmtPct(pnlPercent)}
          </text>
        </>
      )}
    </g>
  );
}

export default function PortfolioHeatmap({ positions }: Props) {
  const data: Node[] = positions
    .filter((p) => p.market_value > 0)
    .map((p) => ({
      name: p.ticker,
      size: p.market_value,
      pnlPercent: p.pnl_percent,
    }));

  return (
    <div className="flex h-full flex-col">
      <PanelTitle>Portfolio Heatmap</PanelTitle>
      <div className="min-h-0 flex-1 p-1" data-testid="heatmap">
        {data.length === 0 ? (
          <Empty />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <Treemap
              data={data}
              dataKey="size"
              isAnimationActive={false}
              content={<Cell />}
            />
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

function Empty() {
  return (
    <div className="flex h-full items-center justify-center text-xs text-gray-600">
      No positions yet
    </div>
  );
}
