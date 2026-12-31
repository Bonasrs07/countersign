import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const askForCalendars = async (page: Page) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Ask for a purchase/ }).click();
  await page.getByRole('button', { name: 'Ask for it' }).click();
  await expect(page.locator('.next')).toContainText('Nothing has been bought.');
};

test('ask as the assistant, sign as the person', async ({ page }) => {
  await askForCalendars(page);
  const slip = page.locator('.slip');
  await expect(slip).toContainText('24 Desk calendar');
  await slip.getByRole('button', { name: 'Sign the order' }).click();
  await expect(slip).toContainText('Signed by a person');

  await page.getByRole('button', { name: /Check stock/ }).click();
  await page.getByLabel(/only low/i).check();
  await page.getByRole('button', { name: 'Call the tool' }).click();
  await expect(page.getByRole('row', { name: /CAL-01/ })).toContainText('24');
});

test('declining leaves nothing on order, and the slip survives a reload', async ({ page }) => {
  await askForCalendars(page);
  await page.getByRole('button', { name: 'Decline' }).click();
  await expect(page.locator('.slip')).toContainText('Declined by a person');
  await page.reload();
  await expect(page.locator('.slip')).toContainText('Declined by a person');
});

test('a slip from an assistant connected outside shows up by itself', async ({ page, request }) => {
  await page.goto('/');
  const address = await page.locator('.connect code').innerText();
  const meta = {
    'io.modelcontextprotocol/protocolVersion': '2026-07-28',
    'io.modelcontextprotocol/clientInfo': { name: 'outside', version: '1' },
    'io.modelcontextprotocol/clientCapabilities': {},
  };
  await request.post(address, {
    headers: {
      Accept: 'application/json, text/event-stream',
      'MCP-Protocol-Version': '2026-07-28',
      'Mcp-Method': 'tools/call',
      'Mcp-Name': 'request_purchase',
    },
    data: {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: {
        name: 'request_purchase',
        arguments: { item_id: 'WAX-01', units: 40, reason: 'Six left' },
        _meta: meta,
      },
    },
  });
  await expect(page.locator('.slip')).toContainText('40 Sealing wax', { timeout: 10_000 });
});

test('says so when the server does not answer', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Call the tool' })).toBeVisible();
  await page.route('**/mcp/**', (route) => route.abort());
  await page.getByRole('button', { name: 'Call the tool' }).click();
  await expect(page.getByText('The server did not answer. Try again.')).toBeVisible();
});

test('no accessibility problems, no sideways scroll, no errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await askForCalendars(page);
  await page.getByRole('button', { name: 'Sign the order' }).click();
  await askForCalendars(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});
