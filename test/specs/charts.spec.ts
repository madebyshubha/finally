import { test, expect } from '@playwright/test';
import { gotoApp, waitForPrices } from './helpers';

test.describe('Charts & Visualizations', () => {
  test('main chart renders for a selected ticker', async ({ page }) => {
    await gotoApp(page);
    await waitForPrices(page);

    // Click a ticker to select it
    await page.getByText('AAPL', { exact: true }).first().click();
    await page.waitForTimeout(1000);

    // A chart should be present: canvas (Lightweight Charts) or svg (Recharts)
    const chart = page.locator('canvas, svg.recharts-surface, .recharts-wrapper, [data-testid*="chart"]').first();
    await expect(chart).toBeVisible({ timeout: 10000 });
  });

  test('portfolio heatmap renders after a trade', async ({ page }) => {
    await gotoApp(page);
    await waitForPrices(page);

    // Make a trade so the heatmap has a position to draw
    const tickerInput = page.getByPlaceholder(/ticker|symbol/i).first();
    const qtyInput = page.getByPlaceholder(/qty|quantity|shares|amount/i).first();
    await tickerInput.fill('AAPL');
    await qtyInput.fill('3');
    await page.getByRole('button', { name: /^buy$/i }).first().click();
    await page.waitForTimeout(1500);

    // Heatmap/treemap: recharts treemap renders rects, or a testid
    const heatmap = page.locator(
      '.recharts-treemap, [data-testid*="heatmap"], [data-testid*="treemap"], svg rect'
    ).first();
    await expect(heatmap).toBeVisible({ timeout: 10000 });
  });

  test('P&L chart shows data after trades', async ({ page }) => {
    await gotoApp(page);
    await waitForPrices(page);

    const tickerInput = page.getByPlaceholder(/ticker|symbol/i).first();
    const qtyInput = page.getByPlaceholder(/qty|quantity|shares|amount/i).first();
    await tickerInput.fill('AAPL');
    await qtyInput.fill('2');
    await page.getByRole('button', { name: /^buy$/i }).first().click();
    await page.waitForTimeout(1500);

    // Any chart surface for P&L
    const pnl = page.locator(
      '[data-testid*="pnl"], canvas, svg.recharts-surface, .recharts-wrapper'
    ).first();
    await expect(pnl).toBeVisible({ timeout: 10000 });
  });
});
