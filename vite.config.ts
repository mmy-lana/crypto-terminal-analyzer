import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    // SEC-001: production source maps are intentionally not emitted (policy:
    // drop). The repo is public MIT and no error-reporting pipeline consumes
    // maps, so shipping them only adds ~1.5 MB to the deploy.
  },
  test: {
    // jsdom by default so component tests render real DOM. Pure-logic suites
    // under src/utils and src/services opt back into `node` with a
    // `// @vitest-environment node` docblock, which keeps them fast.
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    reporters: ['default'],
  },
});
