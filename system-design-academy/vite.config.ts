import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { providerProxy } from './server/vite-plugin.ts'

export default defineConfig({
  plugins: [react(), tailwindcss(), providerProxy()],
  test: { environment: 'node' },
} as never)
