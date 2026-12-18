import { useState } from 'react'
import { supabase } from '../lib/supabase'
import Icon from './Icon'

/** หน้าเข้าสู่ระบบ (ใช้เมื่อตั้ง VITE_REQUIRE_AUTH=true และเปิด RLS แบบ authenticated เท่านั้น) */
export default function LoginScreen() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!supabase || busy) return
    if (!email.trim() || !password) {
      setErr('กรอกอีเมลและรหัสผ่าน')
      return
    }
    setBusy(true)
    setErr('')
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (error) {
      setErr(
        /invalid|credentials/i.test(error.message)
          ? 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'
          : error.message,
      )
      setBusy(false)
    }
    // ถ้าสำเร็จ onAuthStateChange ที่ App จะสลับเข้าแอปให้เอง
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center bg-iosBg px-4">
      <form onSubmit={submit} className="ios-card flex flex-col gap-3 p-5">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EAF1F8] text-iosBlue">
          <Icon name="lock" size={22} />
        </div>
        <div>
          <div className="text-[22px] font-extrabold leading-tight tracking-[-0.01em]">เข้าสู่ระบบสำนักงาน</div>
          <div className="mt-1 text-[13px] leading-relaxed text-muted">
            ใช้อีเมลและรหัสผ่านที่ผู้ดูแลระบบออกให้สำหรับสำนักงาน
          </div>
        </div>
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
          <div className="flex items-center gap-1.5 text-[13px] font-semibold text-iosRed">
            <Icon name="alertCircle" size={15} />
            {err}
          </div>
        )}
        <button
          type="submit"
          disabled={busy || !email.trim() || !password}
          className="ios-btn mt-1 bg-ink font-bold text-white"
        >
          {busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}
        </button>
      </form>
    </div>
  )
}
