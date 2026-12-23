import { SIDE_LABEL, type Appointment } from '../types'
import { thaiDateLabel, thaiTimeRange } from '../lib/thai'
import { partyRows } from '../lib/appointments'
import Icon from './Icon'
import PartyLines from './PartyLines'

/**
 * แถวนัดแบบสั้น แตะเพื่อดูรายละเอียดเต็ม
 * ลำดับการอ่าน: ศาล → วันที่ → เวลา → หมายเลขคดี → คู่ความ → นัดอะไร → Note → ทนาย/สถานะ
 * ออกแบบตามหลัก visual hierarchy: จุดโฟกัสเดียวต่อการ์ด (นัดอะไร), meta เป็นข้อความเบา,
 * คู่ความจัดเป็นแนวคอลัมน์เดียวกัน และลดจำนวนแคปซูล/เส้นคั่นที่ไม่จำเป็น
 */
export default function Timeline({
  items,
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
    <div className="flex flex-col gap-3">
      {items.map((a) => {
        const done = a.status === 'done'
        const cancelled = a.status === 'cancelled'
        const hasParties = partyRows(a).length > 0
        const hearing = a.hearing_type?.trim()
        const note = a.note?.trim()
        const dim = done || cancelled
        return (
          <button
            key={a.id}
            onClick={() => onOpen(a)}
            className="ios-card flex w-full flex-col gap-3 p-4 text-left transition-transform active:scale-[0.99]"
          >
            {/* 1. ศาล */}
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EAF1F8] text-iosBlue">
                <Icon name="mapPin" size={14} />
              </span>
              <div className="min-w-0 flex-1">
                <div
                  className={`break-words text-[15.5px] font-bold leading-snug tracking-[-0.005em] ${
                    dim ? 'text-muted line-through' : 'text-ink'
                  }`}
                >
                  {a.court}
                </div>
                {a.room ? <div className="mt-0.5 text-[12px] text-muted">{a.room}</div> : null}
              </div>
            </div>

            {/* 2. วันที่ 3. เวลา 4. หมายเลขคดี */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pl-[38px] text-[12.5px] font-medium tabular-nums text-muted">
              <span className="inline-flex items-center gap-1">
                <Icon name="calendar" size={12} />
                {thaiDateLabel(a.date, true)}
              </span>
              <span className="inline-flex items-center gap-1">
                <Icon name="clock" size={12} />
                {thaiTimeRange(a.start_time, a.end_time)}
              </span>
              {a.case_no ? (
                <span className="inline-flex items-center gap-1 font-bold text-iosBlue">
                  <Icon name="folder" size={12} />
                  {a.case_no}
                </span>
              ) : null}
            </div>

            {/* 5. ชื่อโจทก์ - จำเลย */}
            {hasParties ? (
              <div className="border-t border-line/80 pt-3">
                <PartyLines appt={a} size="sm" />
              </div>
            ) : null}

            {/* 6. นัดอะไร — จุดโฟกัสของการ์ด */}
            {hearing ? (
              <div className="flex items-start gap-2 rounded-[12px] bg-[#F8F6F1] px-3 py-2.5">
                <Icon name="scale" size={15} className="mt-0.5 shrink-0 text-iosBlue" />
                <span
                  className={`min-w-0 break-words text-[14px] font-bold leading-snug ${
                    dim ? 'text-muted line-through' : 'text-ink'
                  }`}
                >
                  {hearing}
                </span>
              </div>
            ) : null}

            {/* 7. Note */}
            {note ? (
              <div
                className={`line-clamp-2 whitespace-pre-line text-[12.5px] leading-relaxed text-muted ${
                  hasParties || hearing ? '' : 'border-t border-line/80 pt-3'
                }`}
              >
                {note}
              </div>
            ) : null}

            {/* ข้อมูลภายใน: ทนายผู้รับผิดชอบ + ฝ่าย + สถานะ */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] font-semibold text-muted">
              <span className="inline-flex items-center gap-1">
                <Icon name="user" size={12} />
                {a.owner}
              </span>
              {a.side ? (
                <span className={a.side === 'plaintiff' ? 'text-iosBlue' : 'text-iosOrange'}>
                  · ฝ่าย{SIDE_LABEL[a.side]}
                </span>
              ) : null}
              {done ? (
                <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700">
                  <Icon name="check" size={11} />
                  เสร็จแล้ว
                </span>
              ) : cancelled ? (
                <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-iosRed">
                  <Icon name="x" size={11} />
                  ยกเลิก
                </span>
              ) : a.status === 'pending' ? (
                <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-[#FBF4E8] px-2 py-0.5 text-iosOrange">
                  <Icon name="clock" size={11} />
                  รอยืนยัน
                </span>
              ) : null}
            </div>
          </button>
        )
      })}
    </div>
  )
}
