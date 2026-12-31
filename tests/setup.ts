import { applyD1Migrations } from 'cloudflare:test';
import { beforeEach } from 'vitest';
import { db, migrations } from './help';

beforeEach(async () => {
  await applyD1Migrations(db, migrations);
  await db.batch([db.prepare('DELETE FROM slips'), db.prepare('DELETE FROM usage')]);
});
