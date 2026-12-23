/** ดึงข้อความ error ที่อ่านรู้เรื่องจาก Supabase / PostgREST / network */
export function describeError(e: unknown, fallback = 'ซิงก์ไม่สำเร็จ'): string {
  if (!e) return fallback
  if (typeof e === 'string') return e
  if (e instanceof Error && e.message) return e.message
  if (typeof e === 'object') {
    const o = e as Record<string, unknown>
    const msg =
      (typeof o.message === 'string' && o.message) ||
      (typeof o.error_description === 'string' && o.error_description) ||
      (typeof o.msg === 'string' && o.msg) ||
      (typeof o.details === 'string' && o.details) ||
      (typeof o.hint === 'string' && o.hint) ||
      ''
    const code = typeof o.code === 'string' && o.code ? ` (${o.code})` : ''
    if (msg) return `${msg}${code}`
    if (typeof o.status === 'number') return `HTTP ${o.status}`
  }
  return fallback
}

/** คำแนะนำการแก้ไขเบื้องต้นตามข้อความ error */
export function syncHint(error: string): string {
  const s = error.toLowerCase()
  if (/invalid jwt|jwt|401|pgrst301|pgrst303|no authority|signing key|jwks|issuer/i.test(s)) {
    return 'เซสชันล็อกอินหมดอายุหรือไม่ถูกต้อง: ออกจากระบบแล้วเข้าสู่ระบบใหม่ด้วย Supabase Auth (อีเมล/รหัสผ่าน)'
  }
  if (/permission denied for table|permission denied for relation/i.test(s)) {
    return 'ยังไม่ได้เข้าสู่ระบบหรือบัญชีไม่มีสิทธิ์เขียน: กด "เข้าสู่ระบบ" ด้วยอีเมล/รหัสผ่านของ Supabase Auth (ไม่ใช่ Clerk แล้ว) และตรวจว่า user_profiles ของบัญชีเป็น admin/staff + is_active = true'
  }
  if (/row-level security|42501|permission denied|policy/i.test(s)) {
    return 'ถูก RLS บล็อก: รัน supabase/auth_roles.sql เวอร์ชันล่าสุด และตรวจว่า user_profiles ของบัญชีนี้เป็น admin/staff และ is_active = true แล้วออกจากระบบ/เข้าสู่ระบบใหม่'
  }
  if (/pgrst125|invalid path/i.test(s)) {
    return 'URL ของ Supabase ไม่ถูกต้อง: VITE_SUPABASE_URL ต้องเป็น https://<project-ref>.supabase.co เท่านั้น ห้ามมี /rest/v1 หรือ path อื่นต่อท้าย (โค้ดเวอร์ชันนี้อาจตัด path ให้อัตโนมัติแล้ว — ตรวจค่า env ใน Vercel แล้ว Redeploy)'
  }
  if (/does not exist|pgrst205|42p01|schema cache/i.test(s)) {
    return 'ไม่พบตาราง/คอลัมน์: ตรวจว่ารัน supabase/schema.sql, cases_schema.sql, auth_roles.sql ในโปรเจกต์ Supabase เดียวกับ VITE_SUPABASE_URL แล้ว'
  }
  if (/failed to fetch|network|timeout|หมดเวลา|err_name/i.test(s)) {
    return 'เชื่อมต่อ Supabase ไม่ได้: ตรวจ VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY ใน Vercel และ Redeploy หลังแก้ env'
  }
  return 'ตรวจการตั้งค่า Supabase (env, SQL, สิทธิ์) แล้วกดลองซิงก์ใหม่'
}
