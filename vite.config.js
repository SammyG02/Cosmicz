import { copyFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Vercel sends 404.html, with the right status, for any address the shop does not have.
let folder
const notFoundPage = {
  name: 'not-found-page',
  apply: 'build',
  configResolved(config) { folder = config.build.outDir },
  closeBundle() { copyFileSync(join(folder, 'index.html'), join(folder, '404.html')) },
}

export default defineConfig({
  plugins: [react(), notFoundPage],
  // Built-in files would be blocked by the security rules in vercel.json.
  build: { assetsInlineLimit: 0 },
})
