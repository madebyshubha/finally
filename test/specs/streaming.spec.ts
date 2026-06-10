import { test, expect } from '@playwright/test';
import { gotoApp, waitForPrices, DEFAULT_TICKERS } from './helpers';

test.describe('SSE Streaming', () => {
  test('connection indicator shows connected', async ({ page }) => {
    await gotoApp(page);
    await waitForPrices(page);

    // Look for a connection status element (dot/label). Accept text or a green status element.
    const connectedByText = page.getByText(/connected|live|online/i).first();
    const connectedByTestId = page.getByTestId('connection-status');

    const hasText = await connectedByText.isVisible().catch(() => false);
    const hasTestId = await connectedByTestId.isVisible().catch(() => false);

    // Fallback: a green-ish status dot somewhere in the header
    const greenDot = page.locator(
      '[class*="green"], [style*="green"], [class*="connected"]'
    ).first();
    const hasGreen = await greenDot.isVisible().catch(() => false);

    expect(hasText || hasTestId || hasGreen).toBeTruthy();
  });

  test('prices update within a few seconds', async ({ page }) => {
    await gotoApp(page);
    await waitForPrices(page);

    // Snapshot the whole page price area and confirm it changes
    const readPrices = async () => (await page.locator('body').innerText());

    const first = await readPrices();
    let changed = false;
    for (let i = 0; i < 12; i++) {
      await page.waitForTimeout(500);
      const next = await readPrices();
      if (next !== first) {
        changed = true;
        break;
      }
    }
    expect(changed).toBeTruthy();
  });
});
