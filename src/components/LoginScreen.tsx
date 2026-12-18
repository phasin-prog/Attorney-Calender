import { lazy, Suspense, useState } from 'react'
import { useAuth } from '../store/useAuth'
import { hasClerkConfig } from '../lib/clerkConfig'
import { useModal } from '../hooks/useModal'
import Icon from './Icon'

const hasClerk = hasClerkConfig
const ClerkSignInPanel = lazy(() => import('./ClerkSignInPanel'))

/** หน้าต่างเข้าสู่ระบบ (โหมดผู้เยี่ยมชมยังดูนัดอย่างเดียวได้โดยไม่ต้องล็อกอิน) */
export default function LoginScreen({ onClose }: { onClose: () => void }) {
  const signIn = useAuth((s) => s.signIn)
  const panelRef = useModal<HTMLDivElement>(true, onClose)
  const [mode, setMode] = useState<'clerk' | 'supabase'>(hasClerk ? 'clerk' : 'supabase')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (!email.trim() || !password) {
      setErr('กรอกอีเมลและรหัสผ่าน')
      return
    }
    setBusy(true)
    setErr('')
    const error = await signIn(email, password)
    if (error) {
      setErr(error)
      setBusy(false)
      return
    }
    onClose()
  }

  return (
    <div className="fixed inset-0 z-[65]" role="dialog" aria-modal="true" aria-label="เข้าสู่ระบบ">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="absolute inset-0 flex items-center justify-center overflow-y-auto px-4 py-6">
        <div ref={panelRef} className="ios-card w-full max-w-sm p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#EAF1F8] text-iosBlue">
              <Icon name="lock" size={20} />
            </div>
            <button type="button" onClick={onClose} className="icon-btn shrink-0" aria-label="ปิด">
              <Icon name="x" size={18} />
            </button>
          </div>
          <div className="mt-3">
            <div className="text-[20px] font-extrabold leading-tight tracking-[-0.01em]">
              เข้าสู่ระบบเพื่อแก้ไขข้อมูล
            </div>
            <div className="mt-1 text-[13px] leading-relaxed text-muted">
              ผู้เยี่ยมชมดูนัดหมายได้อย่างเดียว · เมื่อเข้าสู่ระบบจะแก้ไขได้ตามสิทธิ์ของบัญชี
            </div>
          </div>

          {hasClerk && (
            <div className="mt-4 grid grid-cols-2 gap-1 rounded-[14px] border border-line bg-[#F8F6F1] p-1">
              <button
                type="button"
                onClick={() => setMode('clerk')}
                className={`min-h-[40px] rounded-[11px] text-[13px] font-semibold transition-colors ${
                  mode === 'clerk' ? 'bg-ink text-white' : 'text-muted'
                }`}
              >
                Clerk Login
              </button>
              <button
                type="button"
                onClick={() => setMode('supabase')}
                className={`min-h-[40px] rounded-[11px] text-[13px] font-semibold transition-colors ${
                  mode === 'supabase' ? 'bg-ink text-white' : 'text-muted'
                }`}
              >
                อีเมล / รหัสผ่าน
              </button>
            </div>
          )}

          {mode === 'clerk' && hasClerk ? (
            <div className="mt-4">
              <Suspense fallback={<div className="ios-card h-40 animate-pulse" />}>
                <ClerkSignInPanel />
              </Suspense>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
              <input
                className="ios-input"
                type="email"
                inputMode="email"
                autoComplete="username"
                placeholder="อีเมล"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoFocus
              />
              <input
                className="ios-input"
                type="password"
                autoComplete="current-password"
                placeholder="รหัสผ่าน"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              {err && (
                <div role="alert" className="flex items-center gap-1.5 text-[13px] font-semibold text-iosRed">
                  <Icon name="alertCircle" size={15} />
                  {err}
                </div>
              )}
              <button
                type="submit"
                disabled={busy || !email.trim() || !password}
                className="ios-btn bg-ink font-bold text-white"
              >
                {busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}
              </button>
            </form>
          )}

          <button
            type="button"
            onClick={onClose}
            className="mt-2 min-h-[44px] w-full rounded-[14px] text-[14px] font-semibold text-muted"
          >
            ดูนัดหมายอย่างเดียวโดยไม่เข้าสู่ระบบ
          </button>
        </div>
      </div>
    </div>
  )
}
