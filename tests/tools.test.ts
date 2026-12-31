import { expect, test } from 'vitest';
import { deskOf } from '../worker/desk';
import { assistant, calendars, db, newDesk, newKey, send } from './help';

const call = async (ai: Awaited<ReturnType<typeof assistant>>, name: string, args = {}) => {
  const result = await ai.callTool({ name, arguments: args });
  return {
    data: result.structuredContent as any,
    text: (result.content as any)[0].text as string,
    isError: result.isError ?? false,
  };
};

test('low stock shows only the items at or below their reorder level', async () => {
  const { ai } = await newDesk();
  const { data } = await call(ai, 'check_stock', { only_low: true });
  expect(data.items.map((item: any) => item.id)).toEqual(['CAL-01', 'INK-01', 'NIB-01', 'NOT-02', 'WAX-01']);
});

test('a search is plain text, not a pattern', async () => {
  const { ai } = await newDesk();
  expect((await call(ai, 'check_stock', { search: 'INK' })).data.items).toHaveLength(2);
  expect((await call(ai, 'check_stock', { search: '%' })).data.items).toHaveLength(0);
  expect((await call(ai, 'check_stock', { search: "' OR 1=1 --" })).data.items).toHaveLength(0);
});

test('sales add up, and a longer period never sells less', async () => {
  const { ai } = await newDesk();
  const week = (await call(ai, 'sales_summary')).data.sales;
  const month = (await call(ai, 'sales_summary', { days: 28 })).data.sales;
  const byHand = await db
    .prepare("SELECT sum(units) AS n FROM sales WHERE item_id = 'NOT-01' AND days_ago <= 7")
    .first<number>('n');
  const notebook = week.find((row: any) => row.id === 'NOT-01');
  expect(notebook).toMatchObject({ units: byHand, revenue: byHand! * 16.5 });
  for (const row of week)
    expect(month.find((other: any) => other.id === row.id).units).toBeGreaterThanOrEqual(row.units);
});

test('open orders come most urgent first', async () => {
  const { ai } = await newDesk();
  const days = (await call(ai, 'open_orders')).data.orders.map((order: any) => order.due_in_days);
  expect(days).toEqual([1, 2, 3, 4, 5, 6]);
});

test('a mistake comes back as a message the assistant can act on', async () => {
  const { ai } = await newDesk();
  const unknown = await call(ai, 'request_purchase', { ...calendars.arguments, item_id: 'CAL-99' });
  expect(unknown).toMatchObject({ isError: true, text: 'There is no item CAL-99. Use check_stock to see the ids.' });
  expect((await call(ai, 'request_purchase', { ...calendars.arguments, units: 5000 })).isError).toBe(true);
  expect((await call(ai, 'request_purchase', { ...calendars.arguments, units: -1 })).isError).toBe(true);
});

test('an assistant cannot bury the person in slips', async () => {
  const { ai } = await newDesk();
  for (let i = 0; i < 12; i++) await call(ai, 'request_purchase', calendars.arguments);
  expect((await call(ai, 'request_purchase', calendars.arguments)).text).toContain('Too many slips are waiting');
});

test('slips disappear after a day', async () => {
  const { ai, book } = await newDesk();
  await call(ai, 'request_purchase', calendars.arguments);
  await db.prepare('UPDATE slips SET created_at = created_at - 90000').run();
  await call(ai, 'request_purchase', calendars.arguments);
  expect((await book()).slips).toHaveLength(1);
});

test('assistants that speak the 2025 version of MCP still work', async () => {
  const ai = await assistant(await deskOf(newKey()), 'old');
  expect((await ai.listTools()).tools).toHaveLength(5);
  expect((await call(ai, 'request_purchase', calendars.arguments)).data.slip.status).toBe('waiting');
});

test('a very long request is refused before it is read', async () => {
  const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: { junk: 'x'.repeat(20_000) } });
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
  expect((await send(`/mcp/${await deskOf(newKey())}`, { method: 'POST', body, headers })).status).toBe(413);
});
