/** The promise of this demo: an assistant can ask, only a person can sign. */
import { expect, test } from 'vitest';
import { assistant, calendars, newDesk, newKey, send } from './help';

test('a request waits, and only becomes an order when the person signs', async () => {
  const { ai, book, decide } = await newDesk();
  const asked = await ai.callTool(calendars);
  expect(asked.structuredContent).toMatchObject({
    slip: { item: 'Desk calendar', units: 24, cost: 216, status: 'waiting' },
  });

  const onOrder = async () => {
    const { items } = (await ai.callTool({ name: 'check_stock', arguments: { search: 'CAL-01' } }))
      .structuredContent as any;
    return items[0].on_order;
  };
  expect(await onOrder()).toBe(0);

  const { slips } = await book();
  expect((await decide(slips[0]!.id, 'sign')).status).toBe(200);
  expect(await onOrder()).toBe(24);
  expect((await ai.callTool({ name: 'list_slips', arguments: {} })).structuredContent).toMatchObject({
    slips: [{ status: 'signed' }],
  });
});

test('no tool can sign', async () => {
  const { ai } = await newDesk();
  const { tools } = await ai.listTools();
  expect(tools.map((tool) => tool.name)).toEqual([
    'check_stock',
    'sales_summary',
    'open_orders',
    'request_purchase',
    'list_slips',
  ]);
  expect(tools.filter((tool) => !tool.annotations?.readOnlyHint).map((tool) => tool.name)).toEqual([
    'request_purchase',
  ]);
});

test('the MCP address does not work as a key', async () => {
  const { ai, desk, book } = await newDesk();
  await ai.callTool(calendars);
  const [slip] = (await book()).slips;

  const withAddress = await send(`/api/slips/${slip!.id}/sign`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${desk}` },
  });
  const withNothing = await send(`/api/slips/${slip!.id}/sign`, { method: 'POST' });
  expect([withAddress.status, withNothing.status]).toEqual([409, 401]);
  expect((await book()).slips[0]!.status).toBe('waiting');
});

test('a person cannot sign or see a slip of another desk', async () => {
  const mine = await newDesk();
  const yours = await newDesk();
  await mine.ai.callTool(calendars);
  const [slip] = (await mine.book()).slips;
  expect((await yours.decide(slip!.id, 'sign')).status).toBe(409);
  expect((await yours.book()).slips).toEqual([]);
});

test('a slip is decided once, even when both buttons are pressed together', async () => {
  const { ai, book, decide } = await newDesk();
  await ai.callTool(calendars);
  const id = (await book()).slips[0]!.id;
  const answers = await Promise.all([decide(id, 'sign'), decide(id, 'decline'), decide(id, 'sign')]);
  expect(answers.map((answer) => answer.status).sort()).toEqual([200, 409, 409]);
});

test('an address that is not a desk opens nothing', async () => {
  expect((await send('/mcp/anything', { method: 'POST' })).status).toBe(404);
  await expect(assistant(newKey().slice(1))).rejects.toThrow();
});
