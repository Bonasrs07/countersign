import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

/** The tests run inside workerd, the runtime Cloudflare uses, with a real D1 database. */
export default defineConfig({
  plugins: [
    cloudflareTest(async () => ({
      main: './worker/index.ts',
      miniflare: {
        compatibilityDate: '2026-12-17',
        d1Databases: ['DB'],
        bindings: { MIGRATIONS: await readD1Migrations('migrations') },
      },
    })),
  ],
  test: { include: ['tests/*.test.ts'], setupFiles: ['tests/setup.ts'] },
});
