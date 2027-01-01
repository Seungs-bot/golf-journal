import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // The backend and Supabase only accept this address, so never move to another port.
  server: { port: 5173, strictPort: true },
})
