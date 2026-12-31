/** All visitors together. It keeps the demo far inside Cloudflare's free plan. */
export const CALLS_PER_DAY = 2000;

const today = () => new Date().toISOString().slice(0, 10);

/**
 * Counts one tool call and says if it may go on. Checking and counting are one statement,
 * so two calls cannot both take the last place. Past the limit it writes nothing.
 */
export async function takeCall(db: D1Database, limit = CALLS_PER_DAY) {
  const row = await db
    .prepare(
      `INSERT INTO usage (day, calls) VALUES (?1, 1)
       ON CONFLICT (day) DO UPDATE SET calls = calls + 1 WHERE calls < ?2
       RETURNING calls`,
    )
    .bind(today(), limit)
    .first();
  return row !== null;
}

export async function callsLeft(db: D1Database, limit = CALLS_PER_DAY) {
  const used = await db.prepare('SELECT calls FROM usage WHERE day = ?').bind(today()).first<number>('calls');
  return Math.max(0, limit - (used ?? 0));
}
