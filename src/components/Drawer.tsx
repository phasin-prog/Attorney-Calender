import { useState } from 'react'
import { COURTS } from '../data/courts'
import { downloadAllICS } from '../lib/share'
import type { Appointment } from '../types'
import { useModal } from '../hooks/useModal'
import Icon from './Icon'

/** เมนูด้านข้าง: จัดการทนาย + ส่งออก + ข้อมูล */
export default function Drawer({
  open,
  onClose,
  staff,
  onAddStaff,
  onRemoveStaff,
  items,
  pinnedStaff = [],
  canEdit = true,
  isAdmin = false,
  profileName,
  roleLabel,
  onLogin,
  onSignOut,
  onOpenUsers,
}: {
  open: boolean
  onClose: () => void
  staff: string[]
  onAddStaff: (name: string) => void
  onRemoveStaff: (name: string) => void
  items: Appointment[]
  pinnedStaff?: string[]
  canEdit?: boolean
  isAdmin?: boolean
  profileName?: string
  roleLabel?: string
  onLogin?: () => void
  onSignOut?: () => void
  onOpenUsers?: () => void
}) {
  const [name, setName] = useState('')
  const panelRef = useModal<HTMLDivElement>(open, onClose)
  if (!open) return null

  return (
    <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="เมนูสำนักงาน">
      <div className="absolute inset-0 bg-black/35" onClick={onClose} />
      <div className="relative mx-auto flex h-full max-w-md">
      <div
        ref={panelRef}
        className="relative h-full w-[85%] max-w-xs overflow-y-auto bg-white p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] shadow-xl"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="text-[20px] font-extrabold tracking-[-0.01em]">เมนูสำนักงาน</div>
          <button onClick={onClose} className="icon-btn" aria-label="ปิดเมนู" autoFocus>
            <Icon name="x" size={18} />
          </button>
        </div>

        <div className="mb-4 flex items-center gap-3 rounded-[14px] bg-[#F8F6F1] p-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-muted">
            <Icon name={profileName ? 'user' : 'lock'} size={17} />
          </div>
          <div className="min-w-0">
            <div className="truncate text-[14px] font-bold">
              {profileName ?? 'โหมดผู้เยี่ยมชม'}
            </div>
            <div className="text-[12px] text-muted">{roleLabel ?? 'ดูนัดหมายอย่างเดียว'}</div>
          </div>
        </div>

        <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-muted">
          <Icon name="users" size={14} />
          ทนายในสำนักงาน ({staff.length})
        </div>
        <div className="flex flex-col gap-1.5">
          {staff.map((s) => {
            const pinned = pinnedStaff.includes(s)
            return (
              <div key={s} className="flex min-h-[48px] items-center justify-between rounded-[14px] bg-[#F8F6F1] pl-3.5 pr-1">
                <span className="text-[15px] font-semibold">{s}</span>
                {pinned ? (
                  <span
                    className="flex h-11 w-11 items-center justify-center text-muted/70"
                    title="มีนัดหมายอยู่ จึงลบออกจากรายชื่อไม่ได้"
                    aria-label={`${s} มีนัดหมายอยู่ ลบไม่ได้`}
                  >
                    <Icon name="lock" size={14} />
                  </span>
                ) : canEdit ? (
                  <button
                    onClick={() => {
                      if (window.confirm(`ลบ ${s} ออกจากรายชื่อทนาย?`)) onRemoveStaff(s)
                    }}
                    className="flex h-11 w-11 items-center justify-center rounded-full text-muted transition-colors active:bg-white"
                    aria-label={`ลบ ${s}`}
                  >
                    <Icon name="x" size={16} />
                  </button>
                ) : null}
              </div>
            )
          })}
        </div>
        {canEdit && (
          <div className="mt-2.5 flex gap-2">
            <input
              className="ios-input"
              placeholder="ชื่อทนายใหม่…"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button
              className="ios-btn shrink-0 bg-ink px-4 font-bold text-white"
              onClick={() => {
                if (!name.trim()) return
                onAddStaff(name.trim())
                setName('')
              }}
            >
              <Icon name="plus" size={17} />
              เพิ่ม
            </button>
          </div>
        )}

        {isAdmin && onOpenUsers && (
          <>
            <div className="mb-1.5 mt-6 text-[12px] font-bold text-muted">ผู้ดูแลระบบ</div>
            <button
              type="button"
              onClick={() => {
                onClose()
                onOpenUsers()
              }}
              className="ios-btn w-full border border-line bg-white font-bold text-ink"
            >
              <Icon name="shield" size={17} />
              จัดการผู้ใช้และสิทธิ์
            </button>
            <div className="mt-1.5 text-[11px] leading-relaxed text-muted">
              อนุมัติผู้สมัครใหม่ / กำหนดสิทธิ์ admin · staff · viewer
            </div>
          </>
        )}

        <div className="mb-1.5 mt-6 text-[12px] font-bold text-muted">ส่งออก</div>
        <button
          onClick={() => downloadAllICS(items)}
          disabled={items.length === 0}
          className="ios-btn w-full bg-iosBlue font-bold text-white"
        >
          <Icon name="download" size={17} />
          ดาวน์โหลด .ics ({items.length} นัด)
        </button>
        <div className="mt-1.5 text-[12px] leading-relaxed text-muted">
          นำไฟล์ไปเปิดในปฏิทิน iPhone ได้ทันที
        </div>

        <div className="mb-1.5 mt-6 text-[12px] font-bold text-muted">ข้อมูล</div>
        <div className="flex items-start gap-2.5 rounded-[14px] bg-[#F8F6F1] p-3.5 text-[13px] leading-relaxed text-muted">
          <Icon name="info" size={16} className="mt-0.5 shrink-0" />
          <span>
            มีรายชื่อศาล {COURTS.length} แห่ง
            <br />
            พิมพ์ชื่อศาลเพิ่มเองได้ถ้าไม่มีในรายการ
          </span>
        </div>

        {onLogin && (
          <button
            onClick={() => {
              onClose()
              onLogin()
            }}
            className="ios-btn mt-6 w-full bg-ink font-bold text-white"
          >
            <Icon name="lock" size={17} />
            เข้าสู่ระบบเพื่อแก้ไขข้อมูล
          </button>
        )}
        {onSignOut && (
          <button
            onClick={() => {
              onClose()
              onSignOut()
            }}
            className="ios-btn mt-6 w-full border border-line bg-white font-bold text-iosRed"
          >
            <Icon name="logOut" size={17} />
            ออกจากระบบ
          </button>
        )}
      </div>
      </div>
    </div>
  )
}
