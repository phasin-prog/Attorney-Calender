import { useEffect, type ReactNode } from 'react'
import { ClerkProvider, useAuth as useClerkAuth, useClerk, useUser } from '@clerk/react'
import { setClerkTokenGetter, supabase } from './lib/supabase'
import { CLERK_JWT_TEMPLATE, CLERK_PUBLISHABLE_KEY } from './lib/clerkConfig'
import { useAuth, type AppRole } from './store/useAuth'

const PUBLISHABLE_KEY = CLERK_PUBLISHABLE_KEY
const JWT_TEMPLATE = CLERK_JWT_TEMPLATE
const ADMIN_EMAIL = 'phasinxpasumart@gmail.com'

function normalizeRole(value: unknown): AppRole | null {
  return value === 'admin' || value === 'staff' || value === 'viewer' ? value : null
}

function ClerkBridge() {
  const { isSignedIn, userId, getToken } = useClerkAuth()
  const { user } = useUser()
  const { signOut: clerkSignOut } = useClerk()
  const setClerkUser = useAuth((s) => s.setClerkUser)
  const setClerkSignOut = useAuth((s) => s.setClerkSignOut)

  // ส่ง JWT ของ Clerk ให้ Supabase client (ต้องตั้ง Supabase Third-party Auth + JWT template ชื่อ 'supabase')
  useEffect(() => {
    if (!isSignedIn) {
      setClerkTokenGetter(null)
      return
    }
    setClerkTokenGetter(async () => {
      try {
        const t = await getToken({ template: JWT_TEMPLATE })
        if (t) return t
      } catch {
        /* ถ้าไม่ได้ตั้ง template ให้ลอง token ปกติ */
      }
      try {
        return await getToken()
      } catch {
        return null
      }
    })
    return () => setClerkTokenGetter(null)
  }, [isSignedIn, getToken])

  useEffect(() => {
    setClerkSignOut(async () => {
      await clerkSignOut()
    })
    return () => setClerkSignOut(null)
  }, [clerkSignOut, setClerkSignOut])

  // แปลงข้อมูล Clerk user → โปรไฟล์สิทธิ์ในแอป
  useEffect(() => {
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
  }, [isSignedIn, userId, user, setClerkUser])

  return null
}

export default function ClerkRoot({ children }: { children: ReactNode }) {
  if (!PUBLISHABLE_KEY) return <>{children}</>
  return (
    <ClerkProvider publishableKey={PUBLISHABLE_KEY} afterSignOutUrl="/">
      <ClerkBridge />
      {children}
    </ClerkProvider>
  )
}
