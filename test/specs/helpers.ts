import { Page, expect } from '@playwright/test';

export const DEFAULT_TICKERS = [
  'AAPL', 'GOOGL', 'MSFT', 'AMZN', 'TSLA',
  'NVDA', 'META', 'JPM', 'V', 'NFLX',
];

// Wait until the SSE price stream has populated at least one ticker price.
export async function waitForPrices(page: Page) {
  await expect(async () => {
    const text = await page.locator('body').innerText();
    // A price like 190.23 or $190.23 should be present somewhere
    expect(text).toMatch(/\$?\d{1,5}\.\d{2}/);
  }).toPass({ timeout: 15000 });
}

export async function gotoApp(page: Page) {
  await page.goto('/');
  await page.waitForLoadState('networkidle').catch(() => {});
}
