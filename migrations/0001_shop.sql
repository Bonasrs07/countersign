-- The shop. Everything here is invented, and the tools only read it.
CREATE TABLE items (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  price_cents INTEGER NOT NULL,
  cost_cents INTEGER NOT NULL,
  stock INTEGER NOT NULL,
  reorder_at INTEGER NOT NULL
);

-- Days are counted back from today, so the demo never looks out of date.
CREATE TABLE sales (
  item_id TEXT NOT NULL REFERENCES items (id),
  days_ago INTEGER NOT NULL,
  units INTEGER NOT NULL,
  PRIMARY KEY (item_id, days_ago)
);

CREATE TABLE orders (
  id INTEGER PRIMARY KEY,
  customer TEXT NOT NULL,
  item_id TEXT NOT NULL REFERENCES items (id),
  units INTEGER NOT NULL,
  due_in_days INTEGER NOT NULL
);

-- The only table the demo writes to, apart from the counter below.
-- An assistant can add a row as 'waiting'. Only a person can change its status.
CREATE TABLE slips (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  desk TEXT NOT NULL,
  item_id TEXT NOT NULL REFERENCES items (id),
  units INTEGER NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'signed', 'declined')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX slips_by_desk ON slips (desk, id);
CREATE INDEX slips_by_age ON slips (created_at);

CREATE TABLE usage (
  day TEXT PRIMARY KEY,
  calls INTEGER NOT NULL
);

INSERT INTO items (id, name, price_cents, cost_cents, stock, reorder_at) VALUES
  ('INK-01', 'Bottled ink, midnight blue', 1450, 720, 9, 12),
  ('INK-02', 'Bottled ink, oxblood', 1450, 720, 31, 12),
  ('PEN-01', 'Fountain pen, steel nib', 3900, 2100, 14, 8),
  ('PEN-02', 'Gel pen, black, box of 10', 1200, 560, 46, 20),
  ('NIB-01', 'Spare nib, fine', 850, 380, 4, 10),
  ('NOT-01', 'Dotted notebook, A5', 1650, 790, 58, 25),
  ('NOT-02', 'Pocket notebook, set of 3', 990, 430, 17, 18),
  ('PAP-01', 'Letter paper, 50 sheets', 1100, 480, 22, 15),
  ('ENV-01', 'Envelopes, 50 pack', 780, 310, 40, 15),
  ('WAX-01', 'Sealing wax, red', 640, 250, 6, 6),
  ('CAL-01', 'Desk calendar', 1850, 900, 3, 10),
  ('TAP-01', 'Paper tape, set of 5', 720, 290, 35, 12);

-- 28 days of sales from a formula: a base for each item, a small wobble, busier weekends.
WITH RECURSIVE days (n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM days WHERE n < 28),
  base (item_id, units, seed) AS (VALUES
    ('INK-01', 2, 3), ('INK-02', 0, 5), ('PEN-01', 1, 1), ('PEN-02', 4, 2),
    ('NIB-01', 1, 4), ('NOT-01', 5, 6), ('NOT-02', 2, 1), ('PAP-01', 1, 2),
    ('ENV-01', 2, 5), ('WAX-01', 0, 3), ('CAL-01', 2, 7), ('TAP-01', 1, 6))
INSERT INTO sales (item_id, days_ago, units)
SELECT item_id, n, units + (n * 5 + seed * 3) % 7 / 3 + (n % 7 IN (2, 3))
FROM base, days;

INSERT INTO orders (id, customer, item_id, units, due_in_days) VALUES
  (3107, 'Pellworth School', 'NOT-01', 30, 2),
  (3109, 'Odell and Finch', 'INK-01', 12, 1),
  (3110, 'M. Harrowgate', 'PEN-01', 1, 3),
  (3112, 'The Lantern Reading Club', 'NIB-01', 6, 4),
  (3115, 'Tamsin Vale', 'WAX-01', 2, 5),
  (3116, 'Pellworth School', 'PEN-02', 20, 9),
  (3118, 'Odell and Finch', 'CAL-01', 8, 6),
  (3121, 'R. Castellane', 'PAP-01', 3, 12);
