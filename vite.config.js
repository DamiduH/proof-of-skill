import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  // Phones need HTTPS for the camera. For LAN testing run `npm run dev -- --host`
  // and use Firebase Hosting preview channels, or open via Chrome port forwarding.
  server: { host: false },
  build: {
    chunkSizeWarningLimit: 1200,
  },
})
