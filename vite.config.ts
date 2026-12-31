import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/** Two builds in one folder: the page, then the code that answers /mcp and /api. */
export default defineConfig(({ mode }) =>
  mode === 'worker'
    ? {
        publicDir: false,
        ssr: {
          noExternal: true,
          target: 'webworker',
          resolve: { conditions: ['workerd', 'worker', 'module', 'import'] },
        },
        build: {
          ssr: 'worker/index.ts',
          outDir: 'dist',
          emptyOutDir: false,
          minify: true,
          rolldownOptions: { output: { entryFileNames: '_worker.js' } },
        },
      }
    : { plugins: [react()] },
);
