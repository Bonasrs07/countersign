/** Every SQL statement of the demo. */

export type Slip = {
  id: number;
  item_id: string;
  item: string;
  units: number;
  cost: number;
  reason: string;
  status: 'waiting' | 'signed' | 'declined';
};

const SLIP = `slips.id, item_id, name AS item, units, units * cost_cents / 100.0 AS cost, reason, status
  FROM slips JOIN items ON items.id = item_id`;

const MAX_WAITING = 12;

export async function stock(db: D1Database, desk: string, search: string, onlyLow: boolean) {
  const { results } = await db
    .prepare(
      `SELECT id, name, price_cents / 100.0 AS price, stock, reorder_at,
         (SELECT coalesce(sum(units), 0) FROM slips
          WHERE item_id = items.id AND desk = ?1 AND status = 'signed') AS on_order
       FROM items
       WHERE (instr(lower(name), lower(?2)) OR instr(lower(id), lower(?2)))
         AND (NOT ?3 OR stock <= reorder_at)
       ORDER BY id`,
    )
    .bind(desk, search, onlyLow ? 1 : 0)
    .all<{ id: string; name: string; price: number; stock: number; reorder_at: number; on_order: number }>();
  return results;
}

export async function sales(db: D1Database, days: number) {
  const { results } = await db
    .prepare(
      `SELECT id, name, sum(units) AS units, sum(units) * price_cents / 100.0 AS revenue
       FROM sales JOIN items ON items.id = item_id
       WHERE days_ago <= ?
       GROUP BY id ORDER BY revenue DESC`,
    )
    .bind(days)
    .all<{ id: string; name: string; units: number; revenue: number }>();
  return results;
}

export async function openOrders(db: D1Database, dueWithin: number) {
  const { results } = await db
    .prepare(
      `SELECT orders.id AS "order", customer, item_id, name AS item, units, stock, due_in_days
       FROM orders JOIN items ON items.id = item_id
       WHERE due_in_days <= ? ORDER BY due_in_days`,
    )
    .bind(dueWithin)
    .all<{
      order: number;
      customer: string;
      item_id: string;
      item: string;
      units: number;
      stock: number;
      due_in_days: number;
    }>();
  return results;
}

export async function slips(db: D1Database, desk: string) {
  const { results } = await db
    .prepare(`SELECT ${SLIP} WHERE desk = ? ORDER BY slips.id DESC LIMIT 20`)
    .bind(desk)
    .all<Slip>();
  return results;
}

/** Adds a waiting slip, or returns why it cannot. */
export async function askFor(db: D1Database, desk: string, itemId: string, units: number, reason: string) {
  const [, item, waiting] = await db.batch<{ n: number }>([
    db.prepare('DELETE FROM slips WHERE created_at < unixepoch() - 86400'),
    db.prepare('SELECT count(*) AS n FROM items WHERE id = ?').bind(itemId),
    db.prepare("SELECT count(*) AS n FROM slips WHERE desk = ? AND status = 'waiting'").bind(desk),
  ]);
  if (item?.results[0]?.n !== 1) return `There is no item ${itemId}. Use check_stock to see the ids.`;
  if ((waiting?.results[0]?.n ?? 0) >= MAX_WAITING)
    return 'Too many slips are waiting. A person has to decide on some first.';

  const added = await db
    .prepare('INSERT INTO slips (desk, item_id, units, reason) VALUES (?, ?, ?, ?) RETURNING id')
    .bind(desk, itemId, units, reason)
    .first<{ id: number }>();
  return (await db.prepare(`SELECT ${SLIP} WHERE slips.id = ?`).bind(added!.id).first<Slip>())!;
}

/** A person signs or declines. It only works once, and only on a slip of their own desk. */
export async function decide(db: D1Database, desk: string, id: number, status: 'signed' | 'declined') {
  const { meta } = await db
    .prepare("UPDATE slips SET status = ? WHERE id = ? AND desk = ? AND status = 'waiting'")
    .bind(status, id, desk)
    .run();
  return meta.changes === 1;
}
