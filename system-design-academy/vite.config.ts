import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { providerProxy } from './server/vite-plugin.ts'

export default defineConfig({
  plugins: [react(), tailwindcss(), providerProxy()],
  build: {
    rolldownOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules')) {
            if (id.includes('@xyflow/react')) return 'vendor-xyflow'
            if (id.includes('jspdf') || id.includes('html-to-image') || id.includes('gifenc')) return 'vendor-export'
            if (id.includes('lucide-react')) return 'vendor-icons'
            if (id.includes('react')) return 'vendor-react'
          }
          if (id.includes('/src/content/iso/')) return 'content-iso'
          if (id.includes('/src/content/coverage/')) return 'content-coverage'
          if (id.includes('/src/content/local-labs/')) return 'content-local-labs'
        },
      },
    },
  },
  test: { environment: 'node' },
} as never)
