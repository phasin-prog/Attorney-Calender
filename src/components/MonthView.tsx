import { useMemo, useRef } from 'react'
import { isoDate, thaiMonthLabel } from '../lib/thai'
import { todayStr } from '../store/useAppointments'
import Icon from './Icon'

const DOW = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']

interface Cell {
  date: string
  day: number
  inMonth: boolean
}

/**
 * ปฏิทินรายเดือนแบบ Apple / Google Calendar (mobile)
 * - ตารางเดือนเต็มสัปดาห์ แสดงวันของเดือนก่อน/ถัดไปแบบจาง ๆ (แตะเพื่อกระโดดไปเดือนนั้นได้)
 * - วันที่เลือก = วงกลมทึบสีน้ำเงิน / วันนี้ = ตัวเลขสีน้ำเงินหนา
 * - จุดสีใต้ตัวเลขสูงสุด 3 จุดต่อวัน แทนป้ายตัวเลขจำนวนนัด (ลดความรก)
 * - ปัดซ้าย/ขวาบนตารางเพื่อเปลี่ยนเดือน
 */
export default function MonthView({
  year,
  month,
  counts,
  selected,
  onMonth,
  onSelect,
}: {
  year: number
  month: number // 1-12
  counts: Record<string, number>
  selected: string
  onMonth: (y: number, m: number) => void
  onSelect: (d: string) => void
}) {
  const today = todayStr()
  const touch = useRef<{ x: number; y: number } | null>(null)

  const cells = useMemo<Cell[]>(() => {
    const first = new Date(year, month - 1, 1)
    const offset = first.getDay() // 0 = อาทิตย์
    const total = new Date(year, month, 0).getDate()
    const lastDow = new Date(year, month - 1, total).getDay()
    const trailing = 6 - lastDow
    const count = offset + total + trailing
    const out: Cell[] = []
    for (let i = 0; i < count; i++) {
      const d = new Date(year, month - 1, 1 - offset + i)
      out.push({
        date: isoDate(d.getFullYear(), d.getMonth() + 1, d.getDate()),
        day: d.getDate(),
        inMonth: d.getFullYear() === year && d.getMonth() + 1 === month,
      })
    }
    return out
  }, [year, month])

  const shift = (n: number) => {
    const t = new Date(year, month - 1 + n, 1)
    onMonth(t.getFullYear(), t.getMonth() + 1)
  }

  const go = (c: Cell) => {
    if (!c.inMonth) {
      const [y, m] = c.date.split('-').map(Number)
      onMonth(y, m)
    }
    onSelect(c.date)
  }

  return (
    <section className="ios-card p-4 pb-3" aria-label="ปฏิทินรายเดือน">
      <div className="flex items-center justify-between gap-2 pb-2">
        <button
          type="button"
          onClick={() => shift(-1)}
          className="flex h-11 w-11 items-center justify-center rounded-full text-muted transition-colors active:bg-iosBg"
          aria-label="เดือนก่อน"
        >
          <Icon name="chevronLeft" size={20} />
        </button>
        <div
          className="min-w-0 flex-1 text-center text-[18px] font-extrabold leading-tight tracking-[-0.01em]"
          aria-live="polite"
        >
          {thaiMonthLabel(year, month)}
        </div>
        <button
          type="button"
          onClick={() => shift(1)}
          className="flex h-11 w-11 items-center justify-center rounded-full text-muted transition-colors active:bg-iosBg"
          aria-label="เดือนถัดไป"
        >
          <Icon name="chevronRight" size={20} />
        </button>
      </div>

      <div className="grid grid-cols-7 border-b border-line/80 pb-1.5 text-center text-[11px] font-semibold text-muted">
        {DOW.map((d) => (
          <div key={d} className="py-0.5">
            {d}
          </div>
        ))}
      </div>

      <div
        className="grid grid-cols-7 pt-1"
        onTouchStart={(e) => {
          const t = e.touches[0]
          touch.current = t ? { x: t.clientX, y: t.clientY } : null
        }}
        onTouchEnd={(e) => {
          const s = touch.current
          touch.current = null
          const t = e.changedTouches[0]
          if (!s || !t) return
          const dx = t.clientX - s.x
          const dy = t.clientY - s.y
          if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            shift(dx < 0 ? 1 : -1)
          }
        }}
      >
        {cells.map((c) => {
          const isSelected = c.date === selected
          const isToday = c.date === today
          const n = counts[c.date] ?? 0
          const dots = Math.min(n, 3)
          return (
            <button
              key={c.date}
              type="button"
              onClick={() => go(c)}
              aria-pressed={isSelected}
              aria-current={isToday ? 'date' : undefined}
              aria-label={`${c.day}${n ? ` มี ${n} นัด` : ''}${c.inMonth ? '' : ' (เดือนอื่น)'}`}
              className="flex h-[52px] flex-col items-center justify-center rounded-[12px] transition-colors active:bg-iosBg/70"
            >
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-full text-[15px] tabular-nums transition-colors ${
                  isSelected
                    ? 'bg-iosBlue font-bold text-white shadow-[0_2px_8px_rgba(20,85,154,0.28)]'
                    : isToday
                      ? 'font-extrabold text-iosBlue'
                      : c.inMonth
                        ? 'font-medium text-ink'
                        : 'font-normal text-muted/45'
                }`}
              >
                {c.day}
              </span>
              <span className="mt-1 flex h-1 items-center justify-center gap-[3px]" aria-hidden="true">
                {Array.from({ length: dots }).map((_, i) => (
                  <span
                    key={i}
                    className={`h-1 w-1 rounded-full ${
                      c.inMonth ? 'bg-iosBlue' : 'bg-muted/30'
                    }`}
                  />
                ))}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
