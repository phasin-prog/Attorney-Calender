import { SIDE_LABEL, type Appointment } from '../types'
import { thaiTimeLabel } from '../lib/thai'

/** แถวนัดแบบสั้น แตะเพื่อดูรายละเอียดเต็ม */
export default function Timeline({
  items,
  showDate,
  onOpen,
}: {
  items: Appointment[]
  showDate?: boolean
  onOpen: (a: Appointment) => void
}) {
  if (items.length === 0)
    return (
      <div className="ios-card p-6 text-center text-gray-500">
        ไม่มีนัด — กด + เพื่อเพิ่มนัด
      </div>
    )
  return (
    <div className="flex flex-col gap-2">
      {items.map((a) => (
        <button key={a.id} onClick={() => onOpen(a)} className="ios-card p-3 text-left active:scale-[0.99]">
          <div className={`text-[17px] font-bold ${a.status === 'done' ? 'text-gray-400 line-through' : ''}`}>
            {thaiTimeLabel(a.start_time)}–{thaiTimeLabel(a.end_time)} · {a.client_name}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[14px] text-gray-600">
            <span>
              {showDate ? `${a.date} · ` : ''}
              {a.court}
              {a.room ? ` ${a.room}` : ''}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap gap-1.5 text-[12px] font-semibold">
            <span className="rounded-full bg-iosBg px-2.5 py-1">งาน: {a.owner}</span>
            {a.side ? (
              <span className={`rounded-full px-2.5 py-1 ${a.side === 'plaintiff' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'}`}>
                ฝ่าย{SIDE_LABEL[a.side]}
              </span>
            ) : null}
            {a.status === 'done' ? (
              <span className="rounded-full bg-green-100 px-2.5 py-1 text-green-700">เสร็จแล้ว</span>
            ) : null}
          </div>
        </button>
      ))}
    </div>
  )
}
