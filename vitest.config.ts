import { defineConfig } from 'vitest/config'
import solid from '@solidjs/vite-plugin'

export default defineConfig({
  plugins: [solid({ performanceTracks: false })],
  resolve: {
    conditions: [
      ...(process.env.BENCH_DISTRIBUTION ? [] : ['wfe-source']),
      'solid',
      'browser',
      'development|production',
    ],
    dedupe: ['solid-js', '@solidjs/web', '@solidjs/signals'],
  },
  test: {
    environment: 'jsdom',
    // Keep ProseMirror's class identities shared between the model and plug-ins.
    server: { deps: { inline: [/prosemirror-/] } },
    setupFiles: ['tests/unit/setup.ts'],
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    // Reuse jsdom while each test file keeps its own module context.
    pool: 'vmThreads',
    maxWorkers: 1,
    fileParallelism: false,
  },
})
