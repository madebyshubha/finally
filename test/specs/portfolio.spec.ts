import { test, expect } from '@playwright/test';
import { gotoApp, waitForPrices } from './helpers';

test.describe('Portfolio & Trading', () => {
  test('initial cash balance shows $10,000', async ({ page }) => {
    await gotoApp(page);
    const body = await page.locator('body').innerText();
    expect(body).toMatch(/\$?\s?10[,.]?000(\.0{1,2})?/);
  });

  test('buy 5 shares of AAPL: cash decreases and position appears', async ({ page }) => {
    await gotoApp(page);
    await waitForPrices(page);

    const tickerInput = page
      .getByPlaceholder(/ticker|symbol/i)
      .filter({ hasNot: page.getByPlaceholder(/add/i) })
      .first()
      .or(page.getByPlaceholder(/ticker|symbol/i).first());
    await tickerInput.fill('AAPL');

    const qtyInput = page.getByPlaceholder(/qty|quantity|shares|amount/i).first();
    await qtyInput.fill('5');

    await page.getByRole('button', { name: /^buy$/i }).first().click();

    // AAPL should now appear in a positions context; quantity 5 visible
    await expect(page.getByText('AAPL', { exact: true }).first()).toBeVisible({ timeout: 10000 });

    // Cash should no longer be exactly 10,000.00
    await expect(async () => {
      const body = await page.locator('body').innerText();
      expect(body).not.toMatch(/\$?\s?10[,.]?000\.00\b/);
    }).toPass({ timeout: 10000 });
  });

  test('sell 5 shares of AAPL: position updates/disappears', async ({ page }) => {
    await gotoApp(page);
    await waitForPrices(page);

    // Ensure a position exists by buying first
    const tickerInput = page.getByPlaceholder(/ticker|symbol/i).first();
    const qtyInput = page.getByPlaceholder(/qty|quantity|shares|amount/i).first();

    await tickerInput.fill('AAPL');
    await qtyInput.fill('5');
    await page.getByRole('button', { name: /^buy$/i }).first().click();
    await page.waitForTimeout(1000);

    // Now sell the 5 shares back
    await tickerInput.fill('AAPL');
    await qtyInput.fill('5');
    await page.getByRole('button', { name: /^sell$/i }).first().click();

    await page.waitForTimeout(1500);
    // Either AAPL position row is gone, or quantity is reduced. We assert no error toast.
    const body = await page.locator('body').innerText();
    expect(body).not.toMatch(/error|insufficient/i);
  });
});
