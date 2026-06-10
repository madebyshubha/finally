"use client";

import { useEffect, useRef } from "react";
import {
  createChart,
  ColorType,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from "lightweight-charts";
import type { PriceData } from "@/lib/types";
import type { ChartPoint } from "@/lib/usePriceStream";
import { fmtMoney, fmtPct } from "@/lib/api";
import { PanelTitle } from "./Watchlist";

interface Props {
  ticker: string | null;
  price: PriceData | undefined;
  history: ChartPoint[];
  version: number;
}

export default function PriceChart({ ticker, price, history, version }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Area"> | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const chart = createChart(containerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "#8b949e",
        fontFamily: "var(--font-geist-mono), monospace",
      },
      grid: {
        vertLines: { color: "rgba(42, 49, 66, 0.4)" },
        horzLines: { color: "rgba(42, 49, 66, 0.4)" },
      },
      rightPriceScale: { borderColor: "#2a3142" },
      timeScale: {
        borderColor: "#2a3142",
        timeVisible: true,
        secondsVisible: true,
      },
      crosshair: { mode: 0 },
      autoSize: true,
    });
    const series = chart.addAreaSeries({
      lineColor: "#209dd7",
      topColor: "rgba(32, 157, 215, 0.4)",
      bottomColor: "rgba(32, 157, 215, 0.0)",
      lineWidth: 2,
      priceLineVisible: true,
    });
    chartRef.current = chart;
    seriesRef.current = series;
    return () => {
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  // Reset & repopulate when the selected ticker changes.
  useEffect(() => {
    const series = seriesRef.current;
    if (!series) return;
    const data = dedupe(history).map((p) => ({
      time: p.time as UTCTimestamp,
      value: p.value,
    }));
    series.setData(data);
    chartRef.current?.timeScale().fitContent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticker]);

  // Live-update the last point as new prices stream in.
  useEffect(() => {
    const series = seriesRef.current;
    if (!series || history.length === 0) return;
    const last = history[history.length - 1];
    series.update({ time: last.time as UTCTimestamp, value: last.value });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, ticker]);

  const pctColor =
    (price?.change_percent ?? 0) >= 0 ? "text-gain" : "text-loss";

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-terminal-border px-3 py-2">
        <div className="flex items-baseline gap-3">
          <span className="font-mono text-lg font-bold text-gray-100">
            {ticker ?? "—"}
          </span>
          {price && (
            <>
              <span className="font-mono text-lg tabular-nums text-gray-100">
                ${fmtMoney(price.price)}
              </span>
              <span className={`font-mono text-sm tabular-nums ${pctColor}`}>
                {fmtPct(price.change_percent)}
              </span>
            </>
          )}
        </div>
        <PanelTitle>Live Chart</PanelTitle>
      </div>
      <div ref={containerRef} className="min-h-0 flex-1" data-testid="price-chart" />
    </div>
  );
}

function dedupe(points: ChartPoint[]): ChartPoint[] {
  const out: ChartPoint[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (last && last.time === p.time) last.value = p.value;
    else out.push({ ...p });
  }
  return out;
}
