import { createReadStream, existsSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Dev only: streams a local stand-in clip for the /preview pages at /dev-media/dummy.mp4.
// Drop any MP4 named "dummy vid.mp4" in the repo root (git-ignored, never deployed).
const DUMMY = fileURLToPath(new URL('../../dummy vid.mp4', import.meta.url))
const devMedia = {
  name: 'dev-media',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/dev-media/dummy.mp4', (req, res) => {
      if (!existsSync(DUMMY)) { res.statusCode = 404; return res.end('No dummy vid.mp4 in the repo root') }
      const size = statSync(DUMMY).size
      const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '')
      res.setHeader('Content-Type', 'video/mp4')
      res.setHeader('Accept-Ranges', 'bytes')
      if (!m) { res.setHeader('Content-Length', size); return createReadStream(DUMMY).pipe(res) }
      const start = m[1] ? Number(m[1]) : 0
      const end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1
      res.statusCode = 206
      res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`)
      res.setHeader('Content-Length', end - start + 1)
      createReadStream(DUMMY, { start, end }).pipe(res)
    })
  },
}

export default defineConfig({
  plugins: [react(), devMedia],
  // Phones need HTTPS for the camera. For LAN testing run `npm run dev -- --host`
  // and use Firebase Hosting preview channels, or open via Chrome port forwarding.
  server: { host: false },
  build: {
    chunkSizeWarningLimit: 1200,
  },
})
