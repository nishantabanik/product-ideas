import { preview } from 'vite'

const port = 47822
const site = await preview({ preview: { host: '127.0.0.1', port, strictPort: true } })
try {
  await import('./local-lab-runner.mjs')
} catch (error) {
  await site.close()
  throw error
}
console.log(`Open http://127.0.0.1:${port}/local-cloud-labs in your browser. Keep this terminal open while using the labs.`)
