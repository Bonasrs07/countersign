/** Two doors: /mcp for assistants, /api for the person at the page. Pages serves the rest. */
import { createMcpHandler } from '@modelcontextprotocol/server';
import { DESK, deskOf } from './desk';
import { callsLeft } from './limit';
import * as shop from './shop';
import { buildServer } from './tools';

export type Env = { DB: D1Database; ASSETS: Fetcher };

export default {
  async fetch(request, env): Promise<Response> {
    const path = new URL(request.url).pathname.split('/').slice(1);

    if (path[0] === 'mcp' && path.length === 2) {
      const desk = path[1]!;
      if (!DESK.test(desk)) return json({ error: 'This MCP address is not complete.' }, 404);
      const handler = createMcpHandler(() => buildServer(env.DB, desk), {
        responseMode: 'json',
        maxRequestBodySize: 8192,
        logger: {},
      });
      return handler.fetch(request);
    }

    if (path[0] === 'api') {
      const key = request.headers.get('Authorization')?.match(/^Bearer ([0-9a-f]{32})$/)?.[1];
      if (!key) return json({ error: 'This needs the key of a desk.' }, 401);
      const desk = await deskOf(key);

      if (request.method === 'GET' && path[1] === 'desk' && path.length === 2) {
        const [slips, left] = await Promise.all([shop.slips(env.DB, desk), callsLeft(env.DB)]);
        return json({ slips, callsLeft: left });
      }

      const status = path[3] === 'sign' ? 'signed' : path[3] === 'decline' ? 'declined' : undefined;
      if (request.method === 'POST' && path[1] === 'slips' && status && path.length === 4) {
        const done = await shop.decide(env.DB, desk, Number(path[2]), status);
        return done ? json({ status }) : json({ error: 'This slip is not waiting for you any more.' }, 409);
      }
      return json({ error: 'There is nothing here.' }, 404);
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
