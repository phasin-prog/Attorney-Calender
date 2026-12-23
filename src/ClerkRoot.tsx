import { useEffect, type ReactNode } from 'react'
import { ClerkProvider, useAuth as useClerkAuth, useClerk, useUser } from '@clerk/react'
import { setClerkTokenGetter, supabase } from './lib/supabase'
import { CLERK_JWT_TEMPLATE, CLERK_PROXY_URL, CLERK_PUBLISHABLE_KEY } from './lib/clerkConfig'
import { useAuth, type AppRole } from './store/useAuth'

const PUBLISHABLE_KEY = CLERK_PUBLISHABLE_KEY
const JWT_TEMPLATE = CLERK_JWT_TEMPLATE
const ADMIN_EMAIL = 'phasinxpasumart@gmail.com'

function normalizeRole(value: unknown): AppRole | null {
  return value === 'admin' || value === 'staff' || value === 'viewer' ? value : null
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const part = token.split('.')[1]
    if (!part) return null
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
    return JSON.parse(atob(padded)) as Record<string, unknown>
  } catch {
    return null
  }
}

function ClerkBridge() {
  const { isLoaded, isSignedIn, userId, getToken } = useClerkAuth()
  const { user } = useUser()
  const { signOut: clerkSignOut } = useClerk()
  const setClerkUser = useAuth((s) => s.setClerkUser)
  const setClerkSignOut = useAuth((s) => s.setClerkSignOut)
  const setClerkTokenIssue = useAuth((s) => s.setClerkTokenIssue)

  // ส่ง JWT ของ Clerk ให้ Supabase client (ต้องตั้ง Supabase Third-party Auth + JWT template ชื่อ 'supabase')
  useEffect(() => {
    if (!isLoaded) return
    if (!isSignedIn) {
      setClerkTokenGetter(null)
      setClerkTokenIssue(null)
      return
    }
    let alive = true
    const fetchClerkToken = async () => {
      try {
        const t = await getToken({ template: JWT_TEMPLATE })
        if (t) return t
      } catch {
        /* ยังไม่ได้ตั้ง template → ลอง token ปกติ */
      }
      try {
        return await getToken()
      } catch {
        return null
      }
    }
    setClerkTokenGetter(fetchClerkToken)

    // ตรวจ claims ของ token เพื่อบอกสาเหตุทันทีถ้า JWT template ยังไม่ถูกต้อง
    void fetchClerkToken().then((token) => {
      if (!alive) return
      if (!token) {
        setClerkTokenIssue('ไม่ได้รับ token จาก Clerk — ลองออกจากระบบแล้วเข้าสู่ระบบใหม่')
        return
      }
      const claims = decodeJwtPayload(token)
      const role = claims?.role
      const email = claims?.email
      if (role !== 'authenticated') {
        setClerkTokenIssue(
          'Clerk JWT ยังไม่มี claim role="authenticated" ทำให้ Supabase มองเป็น anon และเขียนข้อมูลไม่ได้ — สร้าง JWT Template ชื่อ "supabase" ใน Clerk Dashboard → ใส่ claims {"role":"authenticated","email":"{{user.primary_email_address}}"} → Save → ออกจากระบบแล้วเข้าสู่ระบบใหม่',
        )
      } else if (!email) {
        setClerkTokenIssue(
          'Clerk JWT ยังไม่มี claim email — เพิ่ม "email": "{{user.primary_email_address}}" ใน JWT Template ชื่อ "supabase" แล้วเข้าสู่ระบบใหม่',
        )
      } else {
        setClerkTokenIssue(null)
      }
    })
    return () => {
      alive = false
      setClerkTokenGetter(null)
    }
  }, [isLoaded, isSignedIn, getToken, setClerkTokenIssue])

  useEffect(() => {
    setClerkSignOut(async () => {
      await clerkSignOut()
    })
    return () => setClerkSignOut(null)
  }, [clerkSignOut, setClerkSignOut])

  // แปลงข้อมูล Clerk user → โปรไฟล์สิทธิ์ในแอป
  useEffect(() => {
    if (!isLoaded) return
    if (!isSignedIn || !user || !userId) {
      setClerkUser(null)
      return
    }
    const email = user.primaryEmailAddress?.emailAddress ?? ''
    const metaRole = normalizeRole((user.publicMetadata as { role?: unknown } | undefined)?.role)
    const role: AppRole =
      metaRole ?? (email.toLowerCase() === ADMIN_EMAIL ? 'admin' : 'staff')
    const fullName =
      user.fullName ||
      [user.firstName, user.lastName].filter(Boolean).join(' ') ||
      email.split('@')[0] ||
      'ผู้ใช้งาน'
    setClerkUser({ id: userId, fullName, email, role })

    // ให้ผู้ใช้ Clerk มีแถวใน user_profiles เพื่อให้ RLS อนุญาตให้แก้ข้อมูล
    // (self-insert policy อนุญาตเฉพาะ role staff/viewer — ส่วน admin ฝั่ง UI มาจาก Clerk metadata/email)
    if (supabase) {
      const profileRole = role === 'admin' ? 'staff' : role
      void supabase
        .from('user_profiles')
        .insert({ user_id: userId, full_name: fullName, email, role: profileRole, is_active: true })
        .then(() => undefined, () => undefined)
    }
  }, [isLoaded, isSignedIn, userId, user, setClerkUser])

  return null
}

export default function ClerkRoot({ children }: { children: ReactNode }) {
  if (!PUBLISHABLE_KEY) return <>{children}</>
  return (
    <ClerkProvider
      publishableKey={PUBLISHABLE_KEY}
      proxyUrl={CLERK_PROXY_URL || undefined}
      afterSignOutUrl="/"
    >
      <ClerkBridge />
      {children}
    </ClerkProvider>
  )
}
