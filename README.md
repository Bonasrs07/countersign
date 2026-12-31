# Countersign

**Demo with invented data:** an MCP server that lets an AI assistant look after a small shop, where the assistant can ask for a purchase but only a person can sign it.

**[Open the live demo](https://countersign-4zh.pages.dev)**

![Countersign: the tools of the assistant on the left, a purchase slip waiting for a signature on the right](docs/screenshot.png)

[MCP](https://modelcontextprotocol.io) is the open standard that AI assistants use to call tools. This server gives them five for Marlow Lane, a stationery shop that does not exist: check stock, sum up sales, list open orders, ask for a purchase and follow up on it. On the page you can press each tool yourself, with no AI key, or copy the address and connect a real assistant.

## Run it

You need [Node.js](https://nodejs.org) 22. No account and no keys.

```sh
npm run demo
```

Then open http://localhost:8788.

## How it works

```mermaid
flowchart LR
  A[AI assistant] -->|"/mcp/desk: read, ask"| W[Worker]
  P[The page, as the assistant] -->|the same address| W
  H[The page, as the person] -->|"/api + key: sign, decline"| W
  W --> D[(D1 database)]
```

| Part | File |
| --- | --- |
| The five tools | `worker/tools.ts` |
| All the SQL | `worker/shop.ts` |
| Who can sign | `worker/desk.ts` |
| The daily limit | `worker/limit.ts` |
| The page's own small MCP client | `src/mcp.ts` |
| Tables and the invented shop | `migrations/0001_shop.sql` |

**Stack:** TypeScript, the official MCP SDK, Cloudflare Pages and D1 (SQLite), React.

This demo runs on Cloudflare. For production apps I use Supabase and Vercel.

## Three decisions

**1. The assistant has no tool that signs.** Many assistants ask the person before they use a tool, but the server cannot check that they did. So this server does not depend on it. `request_purchase` only writes a slip with the status `waiting`, and its answer says that nothing has been bought. Signing happens at another address, on the page.

**2. The address and the key are different things.** The page makes a random key and keeps it in the browser. The MCP address holds only a hash of that key. An assistant that knows the address can ask, and it cannot work out the key that signs. It also gives every visitor a private order book with no sign-up.

**3. The limit is checked and counted in one statement.** The endpoint is public, so all visitors together get 2,000 tool calls a day. `INSERT ... ON CONFLICT DO UPDATE ... WHERE calls < 2000 RETURNING` gives back a row only if there was a place left. Two calls cannot take the same place, and past the limit nothing is written. In Postgres the same statement works.

## Tests

```sh
npm test               # server, in the runtime Cloudflare uses, with a real D1 database
npm run test:browser   # page, in Chromium, at computer and phone size
```

- **Signing** (`tests/signing.test.ts`): no tool can sign, the MCP address does not work as a key, nobody sees another desk, and a slip is decided only once even when the buttons are pressed together.
- **Tools** (`tests/tools.test.ts`): the answers match the database, mistakes come back as messages the assistant can act on, and assistants with the older 2025 version of MCP still work. These tests use the official MCP client.
- **Limit** (`tests/limit.test.ts`): fifty calls at once for ten places, and ten get through.
- **Page** (`tests/browser/`): the whole path from asking to signing, a slip that arrives from outside, and an accessibility check.

## Put it on Cloudflare

Everything used here exists on the free plan.

```sh
npx wrangler login
npx wrangler d1 create countersign            # copy the id into wrangler.jsonc
npx wrangler pages project create countersign --production-branch main
npm run deploy
```

## Left out

- **Accounts.** The key lives in one browser. A real shop needs people with names, so that it knows who signed.
- **A sign-in for the assistant.** MCP uses OAuth for that. Here the address is private and leads only to invented data.
- **A limit for each visitor.** The daily limit is shared, so one person could use it up.
- **The supplier.** A signed slip counts as on order and goes nowhere.

Built by me with AI coding agents.
