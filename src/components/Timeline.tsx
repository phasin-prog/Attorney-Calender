import type { Appointment } from '../types'
import { appleMapsLink, downloadICS, gcalLink, shareAppointment } from '../lib/share'

export default function Timeline({
  items,
  onToggle,
  onDelete,
}: {
  items: Appointment[]
  onToggle: (id: string) => void
  onDelete: (id: string) => void
}) {
  if (items.length === 0)
    return (
      <div className="ios-card p-6 text-center text-gray-500">
        วันนี้ว่าง — กด + เพื่อเพิ่มนัด
      </div>
    )
  return (
    <div className="flex flex-col gap-2">
      {items.map((a) => (
        <div key={a.id} className="ios-card p-3">
          <div className="flex items-start justify-between gap-2">
            <button onClick={() => onToggle(a.id)} className="text-left" title="แตะเพื่อสลับเสร็จ/ยัง">
              <div className={`text-[17px] font-bold ${a.status === 'done' ? 'text-gray-400 line-through' : ''}`}>
                {a.start_time}–{a.end_time} · {a.client_name}
              </div>
              <div className="text-[14px] text-gray-600">
                {a.court}
                {a.room ? ` ${a.room}` : ''} · งาน: {a.owner}
              </div>
              {a.case_no || a.note ? (
                <div className="text-[13px] text-gray-500">
                  {[a.case_no, a.note].filter(Boolean).join(' · ')}
                </div>
              ) : null}
            </button>
            <button onClick={() => onDelete(a.id)} className="p-2 text-gray-400" aria-label="ลบ">
              ✕
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2 text-[14px]">
            <a href={gcalLink(a)} target="_blank" rel="noreferrer" className="rounded-lg bg-iosBg px-3 py-2 font-semibold text-iosBlue">
              GCal
            </a>
            <button onClick={() => downloadICS(a)} className="rounded-lg bg-iosBg px-3 py-2 font-semibold text-iosBlue">
              .ics
            </button>
            <button onClick={() => void shareAppointment(a)} className="rounded-lg bg-iosBg px-3 py-2 font-semibold text-iosBlue">
              แชร์
            </button>
            <a href={appleMapsLink(a.court)} target="_blank" rel="noreferrer" className="rounded-lg bg-iosBg px-3 py-2 font-semibold text-iosBlue">
              Maps
            </a>
            {a.phone ? (
              <a href={`tel:${a.phone}`} className="rounded-lg bg-iosBg px-3 py-2 font-semibold text-iosBlue">
                โทร
              </a>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  )
}
