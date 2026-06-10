"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { usePriceStream } from "@/lib/usePriceStream";
import type {
  ChatAction,
  ChatMessage,
  HistoryPoint,
  Portfolio,
  TradeSide,
  WatchlistItem,
} from "@/lib/types";
import Header from "@/components/Header";
import Watchlist from "@/components/Watchlist";
import PriceChart from "@/components/PriceChart";
import ChatPanel from "@/components/ChatPanel";
import PortfolioHeatmap from "@/components/PortfolioHeatmap";
import PnLChart from "@/components/PnLChart";
import PositionsTable from "@/components/PositionsTable";
import TradeBar from "@/components/TradeBar";

const EMPTY_PORTFOLIO: Portfolio = {
  cash_balance: 0,
  total_value: 0,
  positions_value: 0,
  total_unrealized_pnl: 0,
  positions: [],
};

let msgId = 0;
const nextId = () => `m${++msgId}`;

export default function Home() {
  const stream = usePriceStream();
  const { prices, status, version } = stream;

  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [portfolio, setPortfolio] = useState<Portfolio>(EMPTY_PORTFOLIO);
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatBusy, setChatBusy] = useState(false);

  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  const refreshWatchlist = useCallback(async () => {
    const wl = await api.getWatchlist();
    setWatchlist(wl);
    if (!selectedRef.current && wl.length > 0) setSelected(wl[0].ticker);
  }, []);

  const refreshPortfolio = useCallback(async () => {
    setPortfolio(await api.getPortfolio());
  }, []);

  const refreshHistory = useCallback(async () => {
    try {
      setHistory(await api.getHistory());
    } catch {
      /* history is non-critical */
    }
  }, []);

  // Initial load.
  useEffect(() => {
    void refreshWatchlist();
    void refreshPortfolio();
    void refreshHistory();
  }, [refreshWatchlist, refreshPortfolio, refreshHistory]);

  // Periodic portfolio + history refresh.
  useEffect(() => {
    const id = setInterval(() => {
      void refreshPortfolio();
      void refreshHistory();
    }, 30000);
    return () => clearInterval(id);
  }, [refreshPortfolio, refreshHistory]);

  const tickers = watchlist.map((w) => w.ticker);

  // Derived portfolio value blends live stream prices with last-known portfolio.
  const livePortfolio = computeLiveValue(portfolio, prices);

  const handleSelect = useCallback((t: string) => setSelected(t), []);

  const handleAdd = useCallback(async (ticker: string) => {
    const wl = await api.addWatchlist(ticker);
    setWatchlist(wl);
    setSelected(ticker);
  }, []);

  const handleRemove = useCallback(async (ticker: string) => {
    const wl = await api.removeWatchlist(ticker);
    setWatchlist(wl);
    setSelected((cur) => {
      if (cur !== ticker) return cur;
      return wl.length > 0 ? wl[0].ticker : null;
    });
  }, []);

  const handleTrade = useCallback(
    async (ticker: string, qty: number, side: TradeSide) => {
      const next = await api.trade({ ticker, quantity: qty, side });
      setPortfolio(next);
      void refreshHistory();
    },
    [refreshHistory],
  );

  const handleSend = useCallback(
    async (text: string) => {
      const userMsg: ChatMessage = { id: nextId(), role: "user", content: text };
      const pendingMsg: ChatMessage = {
        id: nextId(),
        role: "assistant",
        content: "",
        pending: true,
      };
      setMessages((m) => [...m, userMsg, pendingMsg]);
      setChatBusy(true);
      try {
        const res = await api.chat(text);
        const actions: ChatAction[] = res.actions_log ?? [];
        setMessages((m) =>
          m.map((msg) =>
            msg.id === pendingMsg.id
              ? { ...msg, content: res.message, actions, pending: false }
              : msg,
          ),
        );
        // The chat may have executed trades / watchlist changes.
        void refreshPortfolio();
        void refreshWatchlist();
        void refreshHistory();
      } catch (e) {
        const detail = e instanceof Error ? e.message : "Something went wrong";
        setMessages((m) =>
          m.map((msg) =>
            msg.id === pendingMsg.id
              ? { ...msg, content: `Error: ${detail}`, pending: false }
              : msg,
          ),
        );
      } finally {
        setChatBusy(false);
      }
    },
    [refreshPortfolio, refreshWatchlist, refreshHistory],
  );

  return (
    <div className="flex h-screen flex-col bg-terminal-bg text-gray-200">
      <Header
        totalValue={livePortfolio.total_value}
        cash={livePortfolio.cash_balance}
        pnl={livePortfolio.total_unrealized_pnl}
        pnlPct={livePortfolio.pnl_percent}
        status={status}
      />

      <div className="flex min-h-0 flex-1">
        {/* Left: watchlist */}
        <aside className="w-72 shrink-0 border-r border-terminal-border bg-terminal-panel">
          <Watchlist
            tickers={tickers}
            prices={prices}
            selected={selected}
            getSparkline={stream.getSparkline}
            onSelect={handleSelect}
            onAdd={handleAdd}
            onRemove={handleRemove}
          />
        </aside>

        {/* Center column */}
        <main className="flex min-w-0 flex-1 flex-col">
          <section className="min-h-0 flex-1 border-b border-terminal-border bg-terminal-panel">
            <PriceChart
              ticker={selected}
              price={selected ? prices[selected] : undefined}
              history={selected ? stream.getChartHistory(selected) : []}
              version={version}
            />
          </section>

          <section className="grid h-72 shrink-0 grid-cols-3 divide-x divide-terminal-border border-b border-terminal-border bg-terminal-panel">
            <PortfolioHeatmap positions={livePortfolio.positions} />
            <PnLChart history={history} />
            <PositionsTable positions={livePortfolio.positions} onSelect={handleSelect} />
          </section>

          <TradeBar defaultTicker={selected} onTrade={handleTrade} />
        </main>

        {/* Right: chat */}
        <aside className="w-80 shrink-0 border-l border-terminal-border bg-terminal-panel">
          <ChatPanel messages={messages} busy={chatBusy} onSend={handleSend} />
        </aside>
      </div>
    </div>
  );
}

interface LivePortfolio extends Portfolio {
  pnl_percent: number;
}

function computeLiveValue(
  portfolio: Portfolio,
  prices: Record<string, { price: number }>,
): LivePortfolio {
  let positionsValue = 0;
  let costBasis = 0;
  const positions = portfolio.positions.map((p) => {
    const live = prices[p.ticker]?.price ?? p.current_price;
    const marketValue = live * p.quantity;
    const cost = p.avg_cost * p.quantity;
    const pnl = marketValue - cost;
    positionsValue += marketValue;
    costBasis += cost;
    return {
      ...p,
      current_price: live,
      market_value: marketValue,
      unrealized_pnl: pnl,
      pnl_percent: cost > 0 ? (pnl / cost) * 100 : 0,
    };
  });
  const totalPnl = positionsValue - costBasis;
  return {
    ...portfolio,
    positions,
    positions_value: positionsValue,
    total_value: portfolio.cash_balance + positionsValue,
    total_unrealized_pnl: totalPnl,
    pnl_percent: costBasis > 0 ? (totalPnl / costBasis) * 100 : 0,
  };
}
