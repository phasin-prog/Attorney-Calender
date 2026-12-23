import type { Appointment } from '../types'
import { partyRows, type PartyKey } from '../lib/appointments'

const TONE: Record<PartyKey | 'legacy', string> = {
  plaintiffs: 'text-iosBlue',
  defendants: 'text-iosOrange',
  petitioners: 'text-[#6B4FA0]',
  objectors: 'text-[#7A6543]',
  legacy: 'text-muted',
}

/**
 * แสดงชื่อโจทก์ / จำเลย / ผู้ร้อง / ผู้คัดค้าน (รองรับหลายคน)
 * ใช้รูปแบบ label–value แบบเอกสารกฎหมาย: ป้ายฝั่งซ้ายคอลัมน์เดียว ชื่อคู่ความอยู่ขวา
 * เพื่อลด visual noise จากป้ายทรงแคปซูลซ้ำ ๆ และอ่านชื่อยาว ๆ ได้ง่าย
 */
export default function PartyLines({
  appt,
  emptyText = 'ไม่ระบุคู่ความ',
  size = 'md',
}: {
  appt: Appointment
  emptyText?: string
  size?: 'sm' | 'md'
}) {
  const rows = partyRows(appt)
  if (rows.length === 0) return <span className="text-[13px] text-muted">{emptyText}</span>
  const nameSize = size === 'sm' ? 'text-[13px]' : 'text-[14px]'
  return (
    <div className="flex flex-col gap-1.5">
      {rows.map((r) => (
        <div key={r.key} className="flex items-start gap-2.5">
          <span
            className={`mt-[3px] w-[50px] shrink-0 text-[11px] font-bold leading-snug ${TONE[r.key]}`}
          >
            {r.label}
          </span>
          <span
            className={`min-w-0 flex-1 break-words font-medium leading-relaxed text-ink ${nameSize}`}
          >
            {r.names.join(', ')}
          </span>
        </div>
      ))}
    </div>
  )
}
