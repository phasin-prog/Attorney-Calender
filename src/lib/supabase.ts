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

export const supabase: SupabaseClient | null = url && anon ? createClient(url, anon) : null

export const hasCloud = (): boolean => supabase !== null
