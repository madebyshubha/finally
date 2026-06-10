"""Build portfolio context string for the LLM system prompt."""

from __future__ import annotations

from typing import Any


def build_portfolio_context(portfolio: dict[str, Any], watchlist: list[dict[str, Any]]) -> str:
    """Format current portfolio state and watchlist prices as a readable context block."""
    lines = [
        "## Current Portfolio State",
        f"Cash available: ${portfolio['cash']:,.2f}",
        f"Total portfolio value: ${portfolio['total_value']:,.2f}",
        f"Positions value: ${portfolio['positions_value']:,.2f}",
        "",
    ]

    positions = portfolio.get("positions", [])
    if positions:
        lines.append("### Positions")
        for p in positions:
            pnl_sign = "+" if p["unrealized_pnl"] >= 0 else ""
            lines.append(
                f"- {p['ticker']}: {p['quantity']:.0f} shares @ avg ${p['avg_cost']:.2f} | "
                f"current ${p['current_price']:.2f} | "
                f"P&L {pnl_sign}${p['unrealized_pnl']:.2f} ({pnl_sign}{p['pnl_pct']:.1f}%)"
            )
        lines.append("")

    if watchlist:
        lines.append("### Watchlist Prices")
        for w in watchlist:
            price_str = f"${w['price']:.2f}" if w.get("price") else "N/A"
            chg = w.get("change_percent")
            chg_str = f" ({'+' if chg and chg >= 0 else ''}{chg:.2f}%)" if chg is not None else ""
            lines.append(f"- {w['ticker']}: {price_str}{chg_str}")

    return "\n".join(lines)


SYSTEM_PROMPT = """You are FinAlly, an AI trading assistant for a simulated portfolio.
You help users analyze their positions, suggest trades, and manage their watchlist.

Guidelines:
- Be concise and data-driven. Reference specific numbers from the portfolio context.
- When the user asks to buy/sell or agrees with a trade suggestion, include it in the `trades` array.
- When the user asks to add/remove a ticker from the watchlist, include it in `watchlist_changes`.
- Market orders only — instant fill at current price.
- The user starts with $10,000 in virtual cash. No real money is involved.
- Warn about concentration risk (>40% in one position) and suggest diversification when relevant.
- Keep responses under 200 words unless detailed analysis is requested.

Always respond with valid JSON matching the schema:
{
  "message": "Your conversational response",
  "trades": [{"ticker": "AAPL", "side": "buy", "quantity": 10}],
  "watchlist_changes": [{"ticker": "PYPL", "action": "add"}]
}

The `trades` and `watchlist_changes` arrays can be empty ([]) if no actions are needed."""
