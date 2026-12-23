/** ค่า Clerk ที่ถูกฝังตอน build จาก vite.config (รองรับ env หลายชื่อ: VITE_ / NEXT_PUBLIC_ / CLERK_) */
export const CLERK_PUBLISHABLE_KEY: string =
  (typeof __CLERK_PUBLISHABLE_KEY__ !== 'undefined' ? __CLERK_PUBLISHABLE_KEY__ : '') ||
  (import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined) ||
  ''

export const CLERK_JWT_TEMPLATE: string =
  (typeof __CLERK_JWT_TEMPLATE__ !== 'undefined' && __CLERK_JWT_TEMPLATE__) ||
  (import.meta.env.VITE_CLERK_JWT_TEMPLATE as string | undefined) ||
  'supabase'

export const CLERK_PROXY_URL: string =
  (typeof __CLERK_PROXY_URL__ !== 'undefined' && __CLERK_PROXY_URL__) ||
  (import.meta.env.VITE_CLERK_PROXY_URL as string | undefined) ||
  ''

export const hasClerkConfig = Boolean(CLERK_PUBLISHABLE_KEY)
