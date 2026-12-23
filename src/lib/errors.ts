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
    return 'Clerk ถูก Supabase ปฏิเสธ: ตรวจสอบ (1) Clerk JWT Template ชื่อ "supabase" มี claims role + email (2) Supabase → Authentication → Third-party auth providers → Clerk ใส่ domain แล้ว หรือลองล็อกอินด้วยแท็บ "อีเมล / รหัสผ่าน" ของ Supabase Auth'
  }
  if (/row-level security|42501|permission denied|policy/i.test(s)) {
    return 'ถูก RLS บล็อก: รัน supabase/auth_roles.sql เวอร์ชันล่าสุดซ้ำ และตรวจว่า user_profiles ของบัญชีนี้เป็น admin/staff และ is_active = true'
  }
  if (/does not exist|pgrst205|42p01|schema cache/i.test(s)) {
    return 'ไม่พบตาราง/คอลัมน์: ตรวจว่ารัน supabase/schema.sql, cases_schema.sql, auth_roles.sql ในโปรเจกต์ Supabase เดียวกับ VITE_SUPABASE_URL แล้ว'
  }
  if (/failed to fetch|network|timeout|หมดเวลา|err_name/i.test(s)) {
    return 'เชื่อมต่อ Supabase ไม่ได้: ตรวจ VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY ใน Vercel และ Redeploy หลังแก้ env'
  }
  return 'ตรวจการตั้งค่า Supabase (env, SQL, สิทธิ์) แล้วกดลองซิงก์ใหม่'
}
