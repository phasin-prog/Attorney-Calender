import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const rawUrl =
  (typeof __SUPABASE_URL__ !== 'undefined' && __SUPABASE_URL__) ||
  (import.meta.env.VITE_SUPABASE_URL as string | undefined) ||
  undefined
const anon =
  (typeof __SUPABASE_ANON_KEY__ !== 'undefined' && __SUPABASE_ANON_KEY__) ||
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ||
  undefined

/** ตัด path ที่เกินมา (เช่น /rest/v1) ให้เหลือ origin เท่านั้น กัน PostgREST ขึ้น PGRST125 */
function normalizeSupabaseUrl(input?: string): string | undefined {
  if (!input) return undefined
  try {
    const u = new URL(input.trim())
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return undefined
    return u.origin
  } catch {
    return undefined
  }
}

const url = normalizeSupabaseUrl(rawUrl)
export const supabaseHost = url ? new URL(url).host : 'ยังไม่ได้ตั้งค่า VITE_SUPABASE_URL'

/**
 * มี client สองตัว:
 *  - baseClient: ใช้ Supabase Auth (email/password) + ผู้เยี่ยมชม (anon)
 *  - clerkClient: ใช้ JWT ของ Clerk ผ่าน Supabase Third-party Auth (เฉพาะตอนล็อกอิน Clerk)
 * แล้วห่อด้วย Proxy ให้ทุกคำสั่ง (.from/.rpc/.channel) วิ่งไป client ที่ถูกต้องอัตโนมัติ
 */
const baseClient: SupabaseClient | null = url && anon ? createClient(url, anon) : null
let clerkClient: SupabaseClient | null = null
let clerkTokenGetter: (() => Promise<string | null>) | null = null

function ensureClerkClient(): SupabaseClient | null {
  if (!url || !anon) return null
  if (!clerkClient) {
    clerkClient = createClient(url, anon, {
      accessToken: async () => {
        if (!clerkTokenGetter) return null
        try {
          return await clerkTokenGetter()
        } catch {
          return null
        }
      },
    })
  }
  return clerkClient
}

/** ให้ ClerkRoot ลงทะเบียนตัวดึง JWT ของ Clerk (ส่ง null = ออกจาก Clerk) */
export function setClerkTokenGetter(fn: (() => Promise<string | null>) | null): void {
  clerkTokenGetter = fn
  if (fn) ensureClerkClient()
}

export const supabase: SupabaseClient | null = baseClient
  ? new Proxy(baseClient, {
      get(target, prop, receiver) {
        // .auth ต้องเป็นของ baseClient เสมอ (supabase.auth ใช้ไม่ได้บน client ที่ตั้ง accessToken)
        if (prop === 'auth') return Reflect.get(target, prop, receiver)
        const active = clerkTokenGetter ? (clerkClient ?? target) : target
        const value = Reflect.get(active, prop, active)
        return typeof value === 'function' ? value.bind(active) : value
      },
    })
  : null

export const hasCloud = (): boolean => supabase !== null
