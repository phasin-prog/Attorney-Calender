import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

/** เปิด TCP/TLS ไปหา Supabase ล่วงหน้า ตั้งแต่ก่อน JS โหลดเสร็จ → คำขอแรกไวกว่า */
function preconnectSupabase(url: string | undefined): Plugin {
  return {
    name: 'preconnect-supabase',
    transformIndexHtml(html) {
      if (!url) return html
      try {
        const origin = new URL(url).origin
        return {
          html,
          tags: [
            {
              tag: 'link',
              attrs: { rel: 'preconnect', href: origin, crossorigin: '' },
              injectTo: 'head-prepend',
            },
          ],
        }
      } catch {
        return html
      }
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  return {
    base: './',
    plugins: [
      react(),
      preconnectSupabase(env.VITE_SUPABASE_URL),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'apple-touch-icon.png', 'icon-512.png'],
        manifest: {
          name: 'นัดหมายทนาย',
          short_name: 'นัดทนาย',
          description: 'ระบบนัดหมายทนายความ iPhone-first',
          theme_color: '#ffffff',
          background_color: '#f2f2f7',
          display: 'standalone',
          start_url: '.',
          icons: [
            { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' },
            { src: 'apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          ],
        },
      }),
    ],
    server: { port: 5173 },
  }
})
