import path from 'node:path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname) } },
  test: {
    globalSetup: './tests/global-setup.ts',
    fileParallelism: false,
    testTimeout: 30_000,
    env: {
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:54329/manfenbao_test',
      JWT_SECRET: 'test-secret-only-for-vitest-0123456789',
      WX_MOCK: '1',
      PURCHASE_ENABLED: '1',
      PRACTICE_ENABLED: '1',
      PUBLIC_BASE_URL: 'http://localhost:3000',
      STORAGE_DIR: './storage/test',
    },
  },
})
