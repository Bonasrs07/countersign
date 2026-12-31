import type { D1Migration } from 'cloudflare:test';
import { env, exports } from 'cloudflare:workers';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { deskOf } from '../worker/desk';

export const { DB: db, MIGRATIONS: migrations } = env as unknown as { DB: D1Database; MIGRATIONS: D1Migration[] };

const worker = (exports as unknown as { default: Fetcher }).default;
export const send = (path: string, init?: RequestInit) =>
  worker.fetch(`https://demo.test${path}`, init as never) as unknown as Promise<Response>;

export const newKey = () => crypto.randomUUID().replaceAll('-', '');

/** The official MCP client, the same code an assistant app would use. */
export async function assistant(desk: string, version: 'new' | 'old' = 'new') {
  const client = new Client(
    { name: 'test', version: '1' },
    version === 'new' ? { versionNegotiation: { mode: 'auto' } } : {},
  );
  const url = new URL(`https://demo.test/mcp/${desk}`);
  await client.connect(
    new StreamableHTTPClientTransport(url, { fetch: (to, init) => send(new URL(to).pathname, init) }),
  );
  return client;
}

export async function newDesk() {
  const key = newKey();
  const desk = await deskOf(key);
  const auth = { Authorization: `Bearer ${key}` };
  return {
    desk,
    ai: await assistant(desk),
    book: async () =>
      (await send('/api/desk', { headers: auth })).json() as Promise<{
        slips: { id: number; status: string }[];
        callsLeft: number;
      }>,
    decide: (id: number, what: 'sign' | 'decline') =>
      send(`/api/slips/${id}/${what}`, { method: 'POST', headers: auth }),
  };
}

export const calendars = {
  name: 'request_purchase',
  arguments: { item_id: 'CAL-01', units: 24, reason: '3 left, 8 promised' },
};
