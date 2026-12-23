import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { describeError } from '../lib/errors'
import { ROLE_LABEL, type AppRole, type UserProfile } from '../store/useAuth'
import { useModal } from '../hooks/useModal'
import Icon from './Icon'

const OWNER_EMAIL = 'phasinxpasumart@gmail.com'

interface UserRow extends UserProfile {
  created_at?: string
}

/** หน้าจอผู้ดูแลระบบ: ดูรายชื่อผู้ใช้ + เปลี่ยนสิทธิ์ / เปิด-ระงับการใช้งาน (RLS ฝั่งเซิร์ฟเวอร์บังคับ admin เท่านั้น) */
export default function AdminUsersSheet({
  onClose,
  currentUserId,
}: {
  onClose: () => void
  currentUserId?: string
}) {
  const panelRef = useModal<HTMLDivElement>(true, onClose)
  const [rows, setRows] = useState<UserRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!supabase) {
      setError('โหมดออฟไลน์ไม่รองรับการจัดการผู้ใช้')
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const { data, error: err } = await supabase
        .from('user_profiles')
        .select('user_id, full_name, email, role, is_active, created_at')
        .order('created_at', { ascending: false })
      if (err) {
        setError(describeError(err, 'โหลดรายชื่อผู้ใช้ไม่สำเร็จ'))
        setRows([])
      } else {
        const list = ((data ?? []) as UserRow[]).map((r) => ({ ...r, user_id: String(r.user_id) }))
        // รออนุมัติ (ยังไม่ active) ขึ้นก่อน แล้วค่อยเรียงตามวันที่สร้างล่าสุด
        list.sort((a, b) => {
          if (a.is_active !== b.is_active) return a.is_active ? 1 : -1
          return (b.created_at ?? '').localeCompare(a.created_at ?? '')
        })
        setRows(list)
      }
    } catch (e) {
      setError(describeError(e, 'โหลดรายชื่อผู้ใช้ไม่สำเร็จ'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const isProtected = (p: UserRow) =>
    p.user_id === currentUserId || p.email?.toLowerCase() === OWNER_EMAIL

  const update = async (p: UserRow, patch: Partial<Pick<UserProfile, 'role' | 'is_active'>>) => {
    if (!supabase || busyId) return
    if (isProtected(p)) return
    const previous = rows
    setBusyId(p.user_id)
    setError('')
    setNotice('')
    setRows((rs) => rs.map((r) => (r.user_id === p.user_id ? { ...r, ...patch } : r)))
    try {
      const { data, error: err } = await supabase
        .from('user_profiles')
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq('user_id', p.user_id)
        .select('user_id')
      if (err) {
        setRows(previous)
        setError(describeError(err, 'บันทึกสิทธิ์ไม่สำเร็จ'))
      } else if (!data || data.length === 0) {
        // RLS ไม่ได้อนุญาตให้แก้แถวนี้ (ไม่ควรเกิดกับ admin)
        setRows(previous)
        setError('ไม่มีสิทธิ์แก้ไขผู้ใช้นี้ (ต้องเป็นผู้ดูแลระบบที่ active)')
      } else {
        setNotice(`บันทึกสิทธิ์ของ ${p.full_name || p.email || 'ผู้ใช้'} แล้ว`)
      }
    } catch (e) {
      setRows(previous)
      setError(describeError(e, 'บันทึกสิทธิ์ไม่สำเร็จ'))
    } finally {
      setBusyId(null)
    }
  }

  const total = rows.length
  const activeCount = rows.filter((r) => r.is_active).length
  const waitingCount = rows.filter((r) => !r.is_active).length

  return (
    <div className="fixed inset-0 z-[63]" role="dialog" aria-modal="true" aria-label="จัดการผู้ใช้และสิทธิ์">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div
        ref={panelRef}
        className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] max-w-md flex-col rounded-t-[24px] bg-white shadow-xl"
      >
        <div className="mx-auto mb-1 mt-2.5 h-1.5 w-12 shrink-0 rounded-full bg-line" />
        <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-1">
          <div className="min-w-0">
            <div className="text-[20px] font-extrabold leading-tight tracking-[-0.01em]">
              ผู้ใช้และสิทธิ์
            </div>
            <div className="mt-0.5 text-[12px] leading-relaxed text-muted">
              ผู้สมัครใหม่จะยังไม่ได้รับสิทธิ์ (รออนุมัติ) จนกว่าจะเปิดใช้งานที่นี่
            </div>
          </div>
          <button type="button" onClick={onClose} className="icon-btn shrink-0" aria-label="ปิด" autoFocus>
            <Icon name="x" size={18} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-3">
          {!loading && rows.length > 0 && (
            <div className="mb-3 grid grid-cols-3 gap-2" aria-label="สรุปผู้ใช้">
              <SummaryChip label="ทั้งหมด" value={total} />
              <SummaryChip label="ใช้งาน" value={activeCount} tone="green" />
              <SummaryChip label="รออนุมัติ/ระงับ" value={waitingCount} tone={waitingCount > 0 ? 'orange' : 'plain'} />
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-3 flex items-start gap-2 rounded-[12px] border border-[#F1C8C2] bg-[#FDF1EF] p-3 text-[12px] leading-relaxed text-[#6b1f17]"
            >
              <Icon name="alertTriangle" size={15} className="mt-0.5 shrink-0 text-iosRed" />
              <span className="min-w-0 break-words">{error}</span>
            </div>
          )}
          {notice && !error && (
            <div
              role="status"
              className="mb-3 flex items-center gap-2 rounded-[12px] border border-emerald-200 bg-emerald-50 p-3 text-[12px] font-semibold text-emerald-800"
            >
              <Icon name="checkCircle" size={15} className="shrink-0" />
              {notice}
            </div>
          )}

          {loading ? (
            <div className="flex flex-col gap-2" aria-busy="true" aria-label="กำลังโหลดรายชื่อผู้ใช้">
              <div className="h-24 animate-pulse rounded-[16px] border border-line bg-[#F8F6F1]" />
              <div className="h-24 animate-pulse rounded-[16px] border border-line bg-[#F8F6F1]" />
              <div className="h-24 animate-pulse rounded-[16px] border border-line bg-[#F8F6F1]" />
            </div>
          ) : rows.length === 0 && !error ? (
            <div className="flex flex-col items-center gap-2 rounded-[16px] border border-line bg-[#F8F6F1] px-5 py-8 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-muted">
                <Icon name="users" size={20} />
              </div>
              <div className="text-[15px] font-bold">ยังไม่มีผู้ใช้ในระบบ</div>
              <div className="text-[13px] text-muted">
                สร้างผู้ใช้ใน Supabase Dashboard → Authentication → Users แล้วจะปรากฏที่นี่
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {rows.map((p) => {
                const locked = isProtected(p)
                const busy = busyId === p.user_id
                const isOwner = p.email?.toLowerCase() === OWNER_EMAIL
                const self = p.user_id === currentUserId
                return (
                  <div
                    key={p.user_id}
                    className={`rounded-[16px] border p-3.5 ${
                      !p.is_active ? 'border-[#F1DFC2] bg-[#FDF9F1]' : 'border-line bg-white'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-iosBg text-[14px] font-extrabold text-iosBlue">
                        {(p.full_name || p.email || '?').trim().charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="break-words text-[15px] font-bold leading-snug">
                          {p.full_name || 'ไม่ระบุชื่อ'}
                        </div>
                        <div className="break-all text-[12px] text-muted">{p.email || '—'}</div>
                        <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-bold">
                          <span
                            className={`rounded-full px-2 py-0.5 ${
                              p.is_active
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-[#FBF4E8] text-iosOrange'
                            }`}
                          >
                            {p.is_active ? 'ใช้งาน' : 'รออนุมัติ / ระงับ'}
                          </span>
                          <span className="rounded-full bg-iosBg px-2 py-0.5 text-muted">
                            {ROLE_LABEL[p.role]}
                          </span>
                          {self && (
                            <span className="rounded-full bg-[#EAF1F8] px-2 py-0.5 text-iosBlue">
                              บัญชีของคุณ
                            </span>
                          )}
                          {isOwner && !self && (
                            <span className="rounded-full bg-[#EAF1F8] px-2 py-0.5 text-iosBlue">
                              ผู้ดูแลหลัก
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {locked ? (
                      <div className="mt-2.5 flex items-center gap-1.5 rounded-[10px] bg-[#F8F6F1] px-2.5 py-2 text-[11px] leading-relaxed text-muted">
                        <Icon name="lock" size={12} className="shrink-0" />
                        {self
                          ? 'ไม่สามารถเปลี่ยนสิทธิ์บัญชีตนเองได้ (กันล็อกตัวเองออกจากระบบ)'
                          : 'บัญชีผู้ดูแลหลักถูกล็อกไว้เป็น admin เสมอ'}
                      </div>
                    ) : (
                      <div className="mt-3 flex items-end gap-2">
                        <div className="min-w-0 flex-1">
                          <label
                            htmlFor={`role-${p.user_id}`}
                            className="text-[11px] font-bold text-muted"
                          >
                            สิทธิ์การใช้งาน
                          </label>
                          <select
                            id={`role-${p.user_id}`}
                            className="ios-input mt-1 min-h-[44px] text-[14px]"
                            value={p.role}
                            disabled={busy}
                            onChange={(e) => void update(p, { role: e.target.value as AppRole })}
                          >
                            {(['viewer', 'staff', 'admin'] as AppRole[]).map((r) => (
                              <option key={r} value={r}>
                                {ROLE_LABEL[r]}
                              </option>
                            ))}
                          </select>
                        </div>
                        {p.is_active ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              if (
                                window.confirm(
                                  `ระงับการใช้งานของ ${p.full_name || p.email}?\nผู้ใช้นี้จะแก้ไขข้อมูลไม่ได้จนกว่าจะเปิดใช้งานอีกครั้ง`,
                                )
                              ) {
                                void update(p, { is_active: false })
                              }
                            }}
                            className="ios-btn min-h-[44px] shrink-0 border border-line bg-white px-3.5 text-[13px] font-bold text-iosRed"
                          >
                            <Icon name="lock" size={15} />
                            ระงับ
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void update(p, { is_active: true })}
                            className="ios-btn min-h-[44px] shrink-0 bg-iosBlue px-3.5 text-[13px] font-bold text-white"
                          >
                            <Icon name="check" size={15} />
                            เปิดใช้งาน
                          </button>
                        )}
                      </div>
                    )}
                    {busy && (
                      <div className="mt-2 flex items-center gap-1.5 text-[12px] text-muted">
                        <Icon name="refresh" size={13} className="animate-spin" />
                        กำลังบันทึก…
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          <div className="mt-3 flex items-start gap-2 rounded-[12px] bg-iosBg p-3 text-[11px] leading-relaxed text-muted">
            <Icon name="shield" size={14} className="mt-0.5 shrink-0" />
            <span>
              สิทธิ์ถูกตรวจซ้ำที่ฐานข้อมูล (RLS) — เฉพาะ admin ที่ active เท่านั้นจึงแก้ไขรายชื่อนี้ได้ ·
              การสร้างบัญชีใหม่ทำผ่าน Supabase Dashboard → Authentication → Users
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

function SummaryChip({
  label,
  value,
  tone = 'plain',
}: {
  label: string
  value: number
  tone?: 'plain' | 'green' | 'orange'
}) {
  const toneClass =
    tone === 'green'
      ? 'text-emerald-700'
      : tone === 'orange'
        ? 'text-iosOrange'
        : 'text-ink'
  return (
    <div className="rounded-[12px] border border-line bg-[#F8F6F1] px-2.5 py-2">
      <div className={`text-[18px] font-extrabold leading-none tabular-nums ${toneClass}`}>{value}</div>
      <div className="mt-1 text-[11px] font-semibold text-muted">{label}</div>
    </div>
  )
}
