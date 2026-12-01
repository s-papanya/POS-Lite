import { defineConfig } from 'vitest/config'

// Unit tests for plain TypeScript (formatting, report math). No browser environment is needed.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
