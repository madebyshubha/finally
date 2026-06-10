import { test, expect } from '@playwright/test';
import { DEFAULT_TICKERS, gotoApp, waitForPrices } from './helpers';

test.describe('Watchlist', () => {
  test('fresh load shows 10 default tickers with numeric prices', async ({ page }) => {
    await gotoApp(page);
    await waitForPrices(page);

    for (const ticker of DEFAULT_TICKERS) {
      await expect(page.getByText(ticker, { exact: true }).first()).toBeVisible();
    }

    // At least one price-formatted number on the page
    const body = await page.locator('body').innerText();
    expect(body).toMatch(/\$?\d{1,5}\.\d{2}/);
  });

  test('add a ticker to the watchlist', async ({ page }) => {
    await gotoApp(page);
    await waitForPrices(page);

    const addInput = page
      .getByPlaceholder(/add ticker|ticker|symbol/i)
      .first();
    await addInput.fill('PYPL');

    const addButton = page.getByRole('button', { name: /^add$/i }).first();
    await addButton.click();

    await expect(page.getByText('PYPL', { exact: true }).first()).toBeVisible({ timeout: 10000 });
  });

  test('remove a ticker from the watchlist', async ({ page }) => {
    await gotoApp(page);
    await waitForPrices(page);

    // Ensure PYPL exists first (add if needed)
    const pypl = page.getByText('PYPL', { exact: true }).first();
    if (!(await pypl.isVisible().catch(() => false))) {
      const addInput = page.getByPlaceholder(/add ticker|ticker|symbol/i).first();
      await addInput.fill('PYPL');
      await page.getByRole('button', { name: /^add$/i }).first().click();
      await expect(pypl).toBeVisible({ timeout: 10000 });
    }

    // Find the row containing PYPL and click its remove control
    const row = page.locator(':text("PYPL")').first();
    const removeBtn = page
      .getByRole('button', { name: /remove|delete|×|x/i })
      .filter({ has: page.locator('xpath=.') });

    // Prefer a remove button within the PYPL row by locating an ancestor
    const rowContainer = row.locator('xpath=ancestor-or-self::*[self::tr or self::li or self::div][1]');
    const rowRemove = rowContainer.getByRole('button').first();
    await rowRemove.click().catch(async () => {
      await removeBtn.first().click();
    });

    await expect(page.getByText('PYPL', { exact: true })).toHaveCount(0, { timeout: 10000 });
  });
});
