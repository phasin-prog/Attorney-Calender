import { create } from 'zustand'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

export type AppRole = 'admin' | 'staff' | 'viewer'

export interface UserProfile {
  user_id: string
  full_name: string
  role: AppRole
  is_active: boolean
  email?: string
}

export interface ClerkIdentity {
  id: string
  fullName: string
  email: string
  role: AppRole
}

export const ROLE_LABEL: Record<AppRole, string> = {
  admin: 'ผู้ดูแลระบบ',
  staff: 'เจ้าหน้าที่ / ทนาย',
  viewer: 'ดูอย่างเดียว',
}

interface AuthState {
  ready: boolean
  session: Session | null
  profile: UserProfile | null
  profileLoading: boolean
  clerkUser: ClerkIdentity | null
  clerkSignOut: (() => Promise<void>) | null
  clerkTokenIssue: string | null
  init: () => void
  setClerkUser: (u: ClerkIdentity | null) => void
  setClerkSignOut: (fn: (() => Promise<void>) | null) => void
  setClerkTokenIssue: (msg: string | null) => void
  signIn: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
}

let started = false

async function fetchProfile(session: Session | null): Promise<UserProfile | null> {
  if (!session?.user || !supabase) return null
  const user = session.user
  try {
    const { data, error } = await supabase
      .from('user_profiles')
      .select('user_id, full_name, role, is_active, email')
      .eq('user_id', user.id)
      .maybeSingle()
    if (!error && data) {
      const p = data as UserProfile
      return { ...p, user_id: String(p.user_id) }
    }
  } catch {
    /* ตาราง profile ยังไม่ถูกสร้าง → ใช้ค่าสำรองด้านล่าง */
  }
  // fallback: ผู้ที่ล็อกอินสำเร็จแต่ยังไม่มีโปรไฟล์ (ก่อนรัน auth_roles.sql)
  return {
    user_id: user.id,
    full_name: (user.user_metadata?.full_name as string) || user.email?.split('@')[0] || 'ผู้ใช้งาน',
    email: user.email,
    role: 'staff',
    is_active: true,
  }
}

export const useAuth = create<AuthState>((set, get) => ({
  ready: false,
  session: null,
  profile: null,
  profileLoading: false,
  clerkUser: null,
  clerkSignOut: null,
  clerkTokenIssue: null,
  init: () => {
    if (started) return
    started = true
    if (!supabase) {
      set({ ready: true })
      return
    }
    const client = supabase
    const applySession = async (session: Session | null) => {
      set({ session, profileLoading: Boolean(session) })
      const profile = await fetchProfile(session)
      if (get().session?.user.id !== session?.user.id) return
      set({ profile, ready: true, profileLoading: false })
    }
    void client.auth.getSession().then(({ data }) => applySession(data.session))
    client.auth.onAuthStateChange((_event, session) => {
      void applySession(session)
    })
  },
  setClerkUser: (u) => set({ clerkUser: u, ready: true }),
  setClerkSignOut: (fn) => set({ clerkSignOut: fn }),
  setClerkTokenIssue: (msg) => set({ clerkTokenIssue: msg }),
  signIn: async (email, password) => {
    if (!supabase) return 'โหมดออฟไลน์ไม่รองรับการเข้าสู่ระบบ'
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) {
      if (/invalid|credentials/i.test(error.message)) return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'
      if (/email not confirmed/i.test(error.message)) return 'อีเมลนี้ยังไม่ถูกยืนยัน กรุณาติดต่อผู้ดูแลระบบ'
      return error.message
    }
    return null
  },
  signOut: async () => {
    const clerkOut = get().clerkSignOut
    if (supabase) await supabase.auth.signOut()
    set({ session: null, profile: null, clerkUser: null })
    if (clerkOut) await clerkOut()
    set({ clerkTokenIssue: null })
  },
}))

export function permissions(
  state: Pick<AuthState, 'session' | 'profile' | 'clerkUser'>,
) {
  const hasClerk = Boolean(state.clerkUser)
  const hasSupabase = Boolean(state.session)
  const signedIn = hasClerk || hasSupabase
  const active = hasClerk ? true : state.profile?.is_active !== false
  const role: AppRole = signedIn
    ? active
      ? (hasClerk ? state.clerkUser!.role : (state.profile?.role ?? 'staff'))
      : 'viewer'
    : 'viewer'
  const canEdit = signedIn && active && (role === 'admin' || role === 'staff')
  const isAdmin = signedIn && active && role === 'admin'
  return { signedIn, role, canEdit, isAdmin }
}
