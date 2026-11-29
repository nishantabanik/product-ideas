import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const rootDir = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..')

export default defineConfig({
  root: rootDir,
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['tests/e2e/**/*.e2e.ts'],
    exclude: ['**/node_modules/**', '**/.git/**', 'src/**'],
    setupFiles: ['tests/e2e/helpers/setup.ts'],
    testTimeout: 15_000,
    hookTimeout: 15_000,
  },
})
