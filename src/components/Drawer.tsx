import { useState } from 'react'
import { COURTS } from '../data/courts'
import { downloadAllICS } from '../lib/share'
import type { Appointment } from '../types'

/** เมนู Hamburger: จัดการทนาย + ส่งออก + ข้อมูล */
export default function Drawer({
  open,
  onClose,
  staff,
  onAddStaff,
  onRemoveStaff,
  items,
}: {
  open: boolean
  onClose: () => void
  staff: string[]
  onAddStaff: (name: string) => void
  onRemoveStaff: (name: string) => void
  items: Appointment[]
}) {
  const [name, setName] = useState('')
  if (!open) return null

  return (
    <div className="fixed inset-0 z-40" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="absolute inset-y-0 left-0 w-[85%] max-w-xs overflow-y-auto bg-white p-4 pt-[max(1rem,env(safe-area-inset-top))] shadow-xl">
        <div className="mb-3 text-[20px] font-extrabold">☰ เมนูสำนักงาน</div>

        <div className="mb-1 text-[13px] font-semibold text-gray-500">👥 ทนายในสำนักงาน ({staff.length})</div>
        <div className="flex flex-col gap-1.5">
          {staff.map((s) => (
            <div key={s} className="flex items-center justify-between rounded-xl bg-iosBg px-3 py-2.5">
              <span className="text-[16px] font-semibold">{s}</span>
              <button onClick={() => onRemoveStaff(s)} className="px-2 text-gray-400" aria-label={`ลบ ${s}`}>
                ✕
              </button>
            </div>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          <input
            className="ios-input"
            placeholder="ชื่อทนายใหม่…"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button
            className="ios-btn shrink-0 bg-black px-4 text-white"
            onClick={() => {
              if (!name.trim()) return
              onAddStaff(name.trim())
              setName('')
            }}
          >
            + เพิ่ม
          </button>
        </div>

        <div className="mb-1 mt-5 text-[13px] font-semibold text-gray-500">📤 ส่งออก</div>
        <button
          onClick={() => downloadAllICS(items)}
          disabled={items.length === 0}
          className="ios-btn w-full bg-iosBlue text-white disabled:opacity-40"
        >
          โหลด .ics นัดทั้งหมด ({items.length})
        </button>
        <div className="mt-1 text-[12px] text-gray-500">
          เอาไฟล์ไปเปิดในปฏิทิน iPhone ได้ทันที
        </div>

        <div className="mb-1 mt-5 text-[13px] font-semibold text-gray-500">ℹ️ ข้อมูล</div>
        <div className="rounded-xl bg-iosBg p-3 text-[14px] text-gray-600">
          ⚖️ มีข้อมูลศาล {COURTS.length} แห่ง
          <br />
          📌 พิมพ์ชื่อศาลเพิ่มเองได้ถ้าไม่มีในลิสต์
        </div>
      </div>
    </div>
  )
}
