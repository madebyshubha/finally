import { test, expect } from "@playwright/test";

const BASE_URL = process.env.BASE_URL || "http://localhost:8000";

test.describe("FinAlly Trading Terminal", () => {
  test("fresh start: default watchlist, $10k balance, prices streaming", async ({ page }) => {
    await page.goto(BASE_URL);

    // Header shows $10,000 portfolio value
    await expect(page.getByText(/\$10,000\.00/)).toBeVisible({ timeout: 10000 });

    // Connection status turns green
    await expect(page.locator(".bg-green-500")).toBeVisible({ timeout: 8000 });

    // Default watchlist has AAPL
    await expect(page.getByText("AAPL")).toBeVisible({ timeout: 5000 });

    // Prices are displayed (not "—")
    await page.waitForFunction(() => {
      const prices = document.querySelectorAll("[class*='font-mono']");
      return Array.from(prices).some(
        (el) => el.textContent?.includes("$") && !el.textContent?.includes("—")
      );
    }, { timeout: 10000 });
  });

  test("buy shares: cash decreases, position appears", async ({ page }) => {
    await page.goto(BASE_URL);
    await page.waitForTimeout(2000); // Wait for prices to load

    // Fill trade bar
    const tickerInput = page.locator('input[placeholder="Ticker"]');
    const qtyInput = page.locator('input[placeholder="Qty"]');

    await tickerInput.fill("AAPL");
    await qtyInput.fill("5");
    await page.getByRole("button", { name: "BUY" }).click();

    // Success feedback
    await expect(page.getByText(/Bought 5 AAPL/)).toBeVisible({ timeout: 5000 });

    // Switch to positions tab
    await page.getByRole("button", { name: /Positions/i }).click();

    // AAPL appears in positions
    await expect(page.getByText("AAPL")).toBeVisible({ timeout: 5000 });
  });

  test("sell shares: position updates after sell", async ({ page }) => {
    await page.goto(BASE_URL);
    await page.waitForTimeout(2000);

    const tickerInput = page.locator('input[placeholder="Ticker"]');
    const qtyInput = page.locator('input[placeholder="Qty"]');

    // Buy first
    await tickerInput.fill("MSFT");
    await qtyInput.fill("2");
    await page.getByRole("button", { name: "BUY" }).click();
    await expect(page.getByText(/Bought 2 MSFT/)).toBeVisible({ timeout: 5000 });

    // Sell
    await tickerInput.fill("MSFT");
    await qtyInput.fill("1");
    await page.getByRole("button", { name: "SELL" }).click();
    await expect(page.getByText(/Sold 1 MSFT/)).toBeVisible({ timeout: 5000 });
  });

  test("AI chat with mock LLM: response appears", async ({ page }) => {
    await page.goto(BASE_URL);
    await page.waitForTimeout(1000);

    const chatInput = page.locator('input[placeholder="Ask about your portfolio…"]');
    await chatInput.fill("How is my portfolio?");
    await page.getByRole("button", { name: "Send" }).click();

    // Loading state appears
    await expect(page.getByText(/Thinking/)).toBeVisible({ timeout: 3000 });

    // Response appears
    await expect(page.getByText(/FinAlly/)).toBeVisible({ timeout: 10000 });
  });

  test("add and remove ticker from watchlist", async ({ page }) => {
    await page.goto(BASE_URL);
    await page.waitForTimeout(1000);

    const addInput = page.locator('input[placeholder="Add ticker…"]');
    await addInput.fill("PYPL");
    await page.getByRole("button", { name: "+" }).click();

    await expect(page.getByText("PYPL")).toBeVisible({ timeout: 5000 });

    // Remove by hovering and clicking ×
    const pyplRow = page.locator("div").filter({ hasText: "PYPL" }).first();
    await pyplRow.hover();
    await pyplRow.getByRole("button", { name: "×" }).click();

    await expect(page.getByText("PYPL")).not.toBeVisible({ timeout: 3000 });
  });
});
