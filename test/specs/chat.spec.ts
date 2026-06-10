import { test, expect } from '@playwright/test';
import { gotoApp, waitForPrices } from './helpers';

test.describe('AI Chat (LLM_MOCK=true)', () => {
  test('send a message and receive an assistant response with no console errors', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await gotoApp(page);
    await waitForPrices(page);

    const chatInput = page
      .getByPlaceholder(/ask|message|chat|assistant/i)
      .first();
    await chatInput.fill('What is my portfolio value?');

    // Snapshot message count before sending
    const sendButton = page
      .getByRole('button', { name: /send|ask/i })
      .first();

    await sendButton.click().catch(async () => {
      await chatInput.press('Enter');
    });

    // The deterministic mock assistant reply should appear (see backend llm/client.py MOCK_RESPONSE).
    await expect(
      page.getByText(/FinAlly, your AI trading assistant/i).first()
    ).toBeVisible({ timeout: 15000 });

    // The user's own message should also be rendered in the conversation.
    await expect(
      page.getByText('What is my portfolio value?').first()
    ).toBeVisible();

    // Filter out benign errors (favicon, network aborts on navigation)
    const meaningful = consoleErrors.filter(
      (e) => !/favicon|net::ERR_ABORTED|EventSource/i.test(e)
    );
    expect(meaningful, `Console errors: ${meaningful.join('\n')}`).toHaveLength(0);
  });
});
