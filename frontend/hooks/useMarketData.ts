"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import type { PriceUpdate } from "@/lib/api";

export type ConnectionStatus = "connected" | "reconnecting" | "disconnected";

export interface UseMarketDataResult {
  prices: Record<string, PriceUpdate>;
  priceHistory: Record<string, number[]>;
  flashState: Record<string, "up" | "down" | null>;
  status: ConnectionStatus;
}

export function useMarketData(): UseMarketDataResult {
  const [prices, setPrices] = useState<Record<string, PriceUpdate>>({});
  const [priceHistory, setPriceHistory] = useState<Record<string, number[]>>({});
  const [flashState, setFlashState] = useState<Record<string, "up" | "down" | null>>({});
  const [status, setStatus] = useState<ConnectionStatus>("disconnected");
  const flashTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const triggerFlash = useCallback((ticker: string, direction: "up" | "down") => {
    if (flashTimers.current[ticker]) {
      clearTimeout(flashTimers.current[ticker]);
    }
    setFlashState((prev) => ({ ...prev, [ticker]: direction }));
    flashTimers.current[ticker] = setTimeout(() => {
      setFlashState((prev) => ({ ...prev, [ticker]: null }));
    }, 500);
  }, []);

  useEffect(() => {
    let es: EventSource | null = null;
    let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      es = new EventSource("/api/stream/prices");

      es.onopen = () => {
        setStatus("connected");
      };

      es.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as Record<string, PriceUpdate>;
          setPrices((prev) => {
            const next = { ...prev };
            Object.values(data).forEach((update) => {
              const prev_entry = prev[update.ticker];
              if (prev_entry && prev_entry.price !== update.price) {
                triggerFlash(update.ticker, update.direction === "up" ? "up" : "down");
              }
              // Accumulate price history (max 100 points for sparkline)
              setPriceHistory((ph) => {
                const existing = ph[update.ticker] || [];
                const updated = [...existing, update.price].slice(-100);
                return { ...ph, [update.ticker]: updated };
              });
              next[update.ticker] = update;
            });
            return next;
          });
        } catch {
          // Ignore parse errors
        }
      };

      es.onerror = () => {
        setStatus("reconnecting");
        es?.close();
        reconnectTimeout = setTimeout(connect, 2000);
      };
    };

    connect();

    return () => {
      es?.close();
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      Object.values(flashTimers.current).forEach(clearTimeout);
    };
  }, [triggerFlash]);

  return { prices, priceHistory, flashState, status };
}
