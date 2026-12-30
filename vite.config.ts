import { copyFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import dts from 'vite-plugin-dts';

export default defineConfig(({ mode }) => {
  if (mode === 'demo') {
    return {
      root: 'demo',
      base: './',
      plugins: [react()],
      server: { port: 5191 },
      build: { outDir: '../demo-dist', emptyOutDir: true },
    };
  }

  return {
    plugins: [
      react(),
      dts({
        include: ['src'],
        bundleTypes: {
          // Use API Extractor's own standard library. TypeScript 7 omits lib.*.d.ts here.
          invokeOptions: { typescriptCompilerFolder: undefined },
        },
        afterBuild: () => {
          // The public entry only references React types, so both declaration formats match.
          copyFileSync('dist/index.d.ts', 'dist/index.d.cts');
        },
      }),
    ],
    build: {
      lib: {
        entry: 'src/index.ts',
        formats: ['es', 'cjs'],
        fileName: (format) => (format === 'es' ? 'index.js' : 'index.cjs'),
      },
      rolldownOptions: {
        external: ['react'],
        output: { banner: "'use client';" },
      },
    },
    test: { environment: 'jsdom', include: ['tests/**/*.test.{ts,tsx}'] },
  };
});
