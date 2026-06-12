"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Header } from "@/components/Header";
import { Watchlist } from "@/components/Watchlist";
import { MainChart } from "@/components/MainChart";
import { PortfolioHeatmap } from "@/components/PortfolioHeatmap";
import { PnLChart } from "@/components/PnLChart";
import { PositionsTable } from "@/components/PositionsTable";
import { TradeBar } from "@/components/TradeBar";
import { ChatPanel } from "@/components/ChatPanel";
import { useMarketData } from "@/hooks/useMarketData";
import { api } from "@/lib/api";
import type { Portfolio, HistoryPoint, WatchlistEntry } from "@/lib/api";

type BottomTab = "heatmap" | "pnl" | "positions";

export default function TradingDashboard() {
  const { prices, priceHistory, flashState, status } = useMarketData();
  const [portfolio, setPortfolio] = useState<Portfolio>({
    cash: 10000,
    positions: [],
    total_value: 10000,
    positions_value: 0,
  });
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [watchlistTickers, setWatchlistTickers] = useState<string[]>([]);
  const [selectedTicker, setSelectedTicker] = useState<string | null>(null);
  const [bottomTab, setBottomTab] = useState<BottomTab>("heatmap");

  const refreshPortfolio = useCallback(async () => {
    try {
      const [p, h] = await Promise.all([api.getPortfolio(), api.getHistory()]);
      setPortfolio(p);
      setHistory(h);
    } catch {
      // Silently ignore — we'll retry on next poll
    }
  }, []);

  const refreshWatchlist = useCallback(async () => {
    try {
      const wl = await api.getWatchlist();
      setWatchlistTickers(wl.map((w) => w.ticker));
      if (!selectedTicker && wl.length > 0) {
        setSelectedTicker(wl[0].ticker);
      }
    } catch {}
  }, [selectedTicker]);

  // Initial load
  useEffect(() => {
    refreshPortfolio();
    refreshWatchlist();
  }, []);

  // Poll portfolio every 5 seconds
  useEffect(() => {
    const id = setInterval(refreshPortfolio, 5000);
    return () => clearInterval(id);
  }, [refreshPortfolio]);

  // Update portfolio positions with live prices from SSE
  useEffect(() => {
    if (Object.keys(prices).length === 0) return;
    setPortfolio((prev) => {
      const updatedPositions = prev.positions.map((p) => {
        const update = prices[p.ticker];
        if (!update) return p;
        const currentPrice = update.price;
        const marketValue = p.quantity * currentPrice;
        const unrealizedPnl = marketValue - p.quantity * p.avg_cost;
        const pnlPct = p.avg_cost > 0 ? (unrealizedPnl / (p.quantity * p.avg_cost)) * 100 : 0;
        return { ...p, current_price: currentPrice, market_value: marketValue, unrealized_pnl: unrealizedPnl, pnl_pct: pnlPct };
      });
      const positionsValue = updatedPositions.reduce((s, p) => s + p.market_value, 0);
      return { ...prev, positions: updatedPositions, positions_value: positionsValue, total_value: prev.cash + positionsValue };
    });
  }, [prices]);

  const handleTrade = async (ticker: string, side: "buy" | "sell", quantity: number) => {
    await api.trade(ticker, side, quantity);
    await refreshPortfolio();
  };

  const handleAddTicker = async (ticker: string) => {
    await api.addTicker(ticker);
    await refreshWatchlist();
  };

  const handleRemoveTicker = async (ticker: string) => {
    await api.removeTicker(ticker);
    setWatchlistTickers((prev) => prev.filter((t) => t !== ticker));
    if (selectedTicker === ticker) setSelectedTicker(null);
  };

  const tabStyle = (tab: BottomTab) => ({
    color: bottomTab === tab ? "#38bdf8" : "#6e7681",
    borderBottom: bottomTab === tab ? "2px solid #38bdf8" : "2px solid transparent",
    cursor: "pointer",
    fontSize: 10,
    padding: "5px 14px",
    fontWeight: bottomTab === tab ? 700 : 400,
    background: "transparent",
    border: "none",
    borderBottomWidth: 2,
    borderBottomStyle: "solid" as const,
    borderBottomColor: bottomTab === tab ? "#38bdf8" : "transparent",
    textTransform: "uppercase" as const,
    letterSpacing: "0.12em",
    textShadow: bottomTab === tab ? "0 0 8px rgba(56,189,248,0.5)" : "none",
    transition: "color 0.2s, text-shadow 0.2s",
    fontFamily: "'Inter', sans-serif",
  });

  return (
    <div
      className="flex flex-col h-full"
      style={{ backgroundColor: "#080c12", color: "#c9d1d9" }}
    >
      <Header
        totalValue={portfolio.total_value}
        cash={portfolio.cash}
        status={status}
      />

      {/* Main content area */}
      <div className="flex flex-1 min-h-0">
        {/* Left column: watchlist + trade bar */}
        <div className="flex flex-col shrink-0" style={{ width: 260 }}>
          <div className="flex-1 min-h-0">
            <Watchlist
              tickers={watchlistTickers}
              prices={prices}
              priceHistory={priceHistory}
              flashState={flashState}
              selectedTicker={selectedTicker}
              onSelectTicker={setSelectedTicker}
              onAddTicker={handleAddTicker}
              onRemoveTicker={handleRemoveTicker}
            />
          </div>
          <TradeBar
            onTrade={handleTrade}
            defaultTicker={selectedTicker || ""}
          />
        </div>

        {/* Middle column: chart + bottom panels */}
        <div className="flex flex-col flex-1 min-w-0 min-h-0">
          {/* Main ticker chart (top half) */}
          <div className="flex-1 min-h-0" style={{ borderBottom: "1px solid #30363d" }}>
            <MainChart
              ticker={selectedTicker}
              priceHistory={selectedTicker ? (priceHistory[selectedTicker] || []) : []}
            />
          </div>

          {/* Bottom: tabs + panel */}
          <div className="flex flex-col" style={{ height: "40%" }}>
            {/* Tab bar */}
            <div
              className="flex shrink-0"
              style={{ borderBottom: "1px solid #21262d", backgroundColor: "rgba(8,12,18,0.8)" }}
            >
              <button style={tabStyle("heatmap")} onClick={() => setBottomTab("heatmap")}>
                Heatmap
              </button>
              <button style={tabStyle("pnl")} onClick={() => setBottomTab("pnl")}>
                P&L Chart
              </button>
              <button style={tabStyle("positions")} onClick={() => setBottomTab("positions")}>
                Positions
              </button>
            </div>

            {/* Tab content */}
            <div className="flex-1 min-h-0 overflow-auto">
              {bottomTab === "heatmap" && (
                <PortfolioHeatmap positions={portfolio.positions} />
              )}
              {bottomTab === "pnl" && (
                <PnLChart history={history} />
              )}
              {bottomTab === "positions" && (
                <PositionsTable positions={portfolio.positions} />
              )}
            </div>
          </div>
        </div>

        {/* Right column: chat */}
        <div className="flex flex-col shrink-0" style={{ width: 300 }}>
          <ChatPanel onTradeExecuted={refreshPortfolio} />
        </div>
      </div>
    </div>
  );
}
