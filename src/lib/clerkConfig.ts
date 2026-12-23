/** ค่า Clerk ที่ถูกฝังตอน build จาก vite.config (รองรับ env หลายชื่อ: VITE_ / NEXT_PUBLIC_ / CLERK_) */
export const CLERK_PUBLISHABLE_KEY: string =
  (typeof __CLERK_PUBLISHABLE_KEY__ !== 'undefined' ? __CLERK_PUBLISHABLE_KEY__ : '') ||
  (import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined) ||
  ''

export const CLERK_JWT_TEMPLATE: string =
  (typeof __CLERK_JWT_TEMPLATE__ !== 'undefined' && __CLERK_JWT_TEMPLATE__) ||
  (import.meta.env.VITE_CLERK_JWT_TEMPLATE as string | undefined) ||
  'supabase'

const explicitProxyUrl =
  (typeof __CLERK_PROXY_URL__ !== 'undefined' && __CLERK_PROXY_URL__) ||
  (import.meta.env.VITE_CLERK_PROXY_URL as string | undefined) ||
  ''

// บน Vercel production (*.vercel.app) ให้ใช้ app-origin proxy /__clerk อัตโนมัติ
// (Clerk SDK auto-proxy ผ่าน process.env ใช้ไม่ได้ใน Vite client runtime จึงคำนวณเอง)
const isVercelProductionHost =
  typeof window !== 'undefined' &&
  /\.vercel\.app$/i.test(window.location.hostname) &&
  CLERK_PUBLISHABLE_KEY.startsWith('pk_live_')

export const CLERK_PROXY_URL: string =
  explicitProxyUrl || (isVercelProductionHost ? `${window.location.origin}/__clerk` : '')

export const hasClerkConfig = Boolean(CLERK_PUBLISHABLE_KEY)
