/** The MCP server: five tools. Four read, one asks. None of them can sign. */
import { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { takeCall } from './limit';
import * as shop from './shop';

const INSTRUCTIONS = `Tools for Marlow Lane, an invented stationery shop.
You can look things up and ask for a purchase. You cannot approve one: a person signs it on the
Countersign page. After request_purchase, say that the slip is waiting for a signature. Do not say
that the order was placed until list_slips shows it as signed.`;

const slip = z.object({
  id: z.int(),
  item_id: z.string(),
  item: z.string(),
  units: z.int(),
  cost: z.number().describe('US dollars'),
  reason: z.string(),
  status: z.enum(['waiting', 'signed', 'declined']),
});

const READS = { readOnlyHint: true, openWorldHint: false };

const CHECK_STOCK = {
  title: 'Check stock',
  description: 'Items in the shop: price, units in stock, the level to reorder at, and units already on order.',
  inputSchema: z.object({
    search: z.string().max(40).default('').describe('Part of a name or an item id. Empty for all.'),
    only_low: z.boolean().default(false).describe('Only items at or below their reorder level'),
  }),
  outputSchema: z.object({
    items: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        price: z.number().describe('US dollars'),
        stock: z.int(),
        reorder_at: z.int(),
        on_order: z.int(),
      }),
    ),
  }),
  annotations: READS,
};

const SALES_SUMMARY = {
  title: 'Sum up sales',
  description: 'Units sold and revenue for each item over the last days, best seller first.',
  inputSchema: z.object({
    days: z.int().min(1).max(28).default(7).describe('How many days back, 1 to 28'),
  }),
  outputSchema: z.object({
    sales: z.array(
      z.object({ id: z.string(), name: z.string(), units: z.int(), revenue: z.number().describe('US dollars') }),
    ),
  }),
  annotations: READS,
};

const OPEN_ORDERS = {
  title: 'List open orders',
  description: 'Customer orders not sent yet, the most urgent first, with the stock left of each item.',
  inputSchema: z.object({
    due_within: z.int().min(0).max(30).default(7).describe('Only orders due within this many days'),
  }),
  outputSchema: z.object({
    orders: z.array(
      z.object({
        order: z.int(),
        customer: z.string(),
        item_id: z.string(),
        item: z.string(),
        units: z.int(),
        stock: z.int(),
        due_in_days: z.int(),
      }),
    ),
  }),
  annotations: READS,
};

const REQUEST_PURCHASE = {
  title: 'Ask for a purchase',
  description:
    'Writes a purchase slip for the supplier. It does not buy anything: the slip waits until a person signs it on the Countersign page.',
  inputSchema: z.object({
    item_id: z
      .string()
      .max(10)
      .describe('An id from check_stock')
      .meta({ examples: ['CAL-01'] }),
    units: z
      .int()
      .min(1)
      .max(200)
      .describe('How many to buy, 1 to 200')
      .meta({ examples: [24] }),
    reason: z
      .string()
      .trim()
      .min(5)
      .max(160)
      .describe('One sentence for the person who decides')
      .meta({ examples: ['3 left, 8 promised to a customer'] }),
  }),
  outputSchema: z.object({ slip, next: z.string() }),
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
};

const LIST_SLIPS = {
  title: 'Follow up on slips',
  description: 'Purchase slips of the last 24 hours and whether a person has signed or declined them.',
  inputSchema: z.object({}),
  outputSchema: z.object({ slips: z.array(slip) }),
  annotations: READS,
};

export function buildServer(db: D1Database, desk: string, limit?: number) {
  const server = new McpServer({ name: 'countersign', version: '1.0.0' }, { instructions: INSTRUCTIONS });

  /** Counts the call, runs it, and answers in both forms: JSON for programs, text for models. */
  async function answer<T extends Record<string, unknown>>(work: () => Promise<T | string>) {
    if (!(await takeCall(db, limit)))
      return problem('The demo has used all its calls for today. It starts again at 00:00 UTC.');
    const result = await work();
    if (typeof result === 'string') return problem(result);
    return { content: [{ type: 'text' as const, text: JSON.stringify(result) }], structuredContent: result };
  }

  server.registerTool('check_stock', CHECK_STOCK, ({ search, only_low }) =>
    answer(async () => ({ items: await shop.stock(db, desk, search, only_low) })),
  );

  server.registerTool('sales_summary', SALES_SUMMARY, ({ days }) =>
    answer(async () => ({ sales: await shop.sales(db, days) })),
  );

  server.registerTool('open_orders', OPEN_ORDERS, ({ due_within }) =>
    answer(async () => ({ orders: await shop.openOrders(db, due_within) })),
  );

  server.registerTool('request_purchase', REQUEST_PURCHASE, ({ item_id, units, reason }) =>
    answer(async () => {
      const result = await shop.askFor(db, desk, item_id, units, reason);
      if (typeof result === 'string') return result;
      return { slip: result, next: 'Nothing has been bought. A person has to sign this slip on the Countersign page.' };
    }),
  );

  server.registerTool('list_slips', LIST_SLIPS, () => answer(async () => ({ slips: await shop.slips(db, desk) })));

  return server;
}

const problem = (text: string) => ({ content: [{ type: 'text' as const, text }], isError: true });

// The first use of a schema is slow. Doing it while the Worker starts keeps it out of the 10 ms
// of processor time that the free plan gives each request.
for (const { inputSchema, outputSchema } of [CHECK_STOCK, SALES_SUMMARY, OPEN_ORDERS, REQUEST_PURCHASE, LIST_SLIPS]) {
  z.toJSONSchema(inputSchema);
  z.toJSONSchema(outputSchema);
}
