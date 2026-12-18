import { SIDE_LABEL, type Appointment } from '../types'
import { thaiDateLabel } from '../lib/thai'
import Icon from './Icon'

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
      <div className="ios-card flex flex-col items-center gap-2 px-6 py-10 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-iosBg text-muted">
          <Icon name="calendarDays" size={22} />
        </div>
        <div className="text-[15px] font-bold">ไม่มีนัดในช่วงนี้</div>
        <div className="text-[13px] text-muted">กดปุ่ม + เพื่อเพิ่มนัดหมายใหม่</div>
      </div>
    )
  return (
    <div className="flex flex-col gap-2.5">
      {items.map((a) => {
        const done = a.status === 'done'
        const cancelled = a.status === 'cancelled'
        return (
          <button
            key={a.id}
            onClick={() => onOpen(a)}
            className="ios-card flex w-full items-start gap-3 p-3.5 text-left transition-transform active:scale-[0.99]"
          >
            <div className="flex w-[64px] shrink-0 flex-col pt-0.5">
              <span
                className={`text-[14px] font-bold leading-tight tabular-nums ${
                  done || cancelled ? 'text-muted' : 'text-iosBlue'
                }`}
              >
                {a.start_time.replace(':', '.')}
              </span>
              <span className="mt-0.5 text-[12px] leading-tight tabular-nums text-muted">
                ถึง {a.end_time.replace(':', '.')}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div
                  className={`min-w-0 text-[16px] font-bold leading-snug ${
                    done ? 'text-muted line-through' : cancelled ? 'text-muted line-through' : ''
                  }`}
                >
                  {a.client_name}
                </div>
                {a.side ? (
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      a.side === 'plaintiff'
                        ? 'bg-[#EAF1F8] text-iosBlue'
                        : 'bg-[#FBF1E3] text-iosOrange'
                    }`}
                  >
                    ฝ่าย{SIDE_LABEL[a.side]}
                  </span>
                ) : null}
              </div>
              <div className="mt-1 flex items-start gap-1.5 text-[13px] leading-snug text-muted">
                <Icon name="mapPin" size={14} className="mt-0.5 shrink-0" />
                <span className="line-clamp-2">
                  {a.court}
                  {a.room ? ` ${a.room}` : ''}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                {showDate ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-iosBg px-2.5 py-1 tabular-nums text-muted">
                    <Icon name="calendar" size={11} />
                    {thaiDateLabel(a.date, true)}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-1 rounded-full bg-iosBg px-2.5 py-1 text-muted">
                  <Icon name="user" size={11} />
                  {a.owner}
                </span>
                {done ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">
                    <Icon name="check" size={11} />
                    เสร็จแล้ว
                  </span>
                ) : cancelled ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-iosRed">
                    <Icon name="x" size={11} />
                    ยกเลิก
                  </span>
                ) : a.status === 'pending' ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FBF4E8] px-2.5 py-1 text-iosOrange">
                    <Icon name="clock" size={11} />
                    รอยืนยัน
                  </span>
                ) : null}
              </div>
            </div>
          </button>
        )
      })}
    </div>
  )
}
