import { useMemo } from 'react'
import { daysInMonth, isoDate, thaiMonthLabel } from '../lib/thai'
import { todayStr } from '../store/useAppointments'
import Icon from './Icon'

const DOW = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']

/** ปฏิทินรายเดือน เลื่อนดูได้หลายเดือน */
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
  const cells = useMemo(() => {
    const first = new Date(year, month - 1, 1).getDay()
    const total = daysInMonth(year, month)
    const arr: (string | null)[] = Array(first).fill(null)
    for (let d = 1; d <= total; d++) arr.push(isoDate(year, month, d))
    return arr
  }, [year, month])

  const shift = (n: number) => {
    const t = new Date(year, month - 1 + n, 1)
    onMonth(t.getFullYear(), t.getMonth() + 1)
  }

  return (
    <section className="ios-card p-3" aria-label="ปฏิทินรายเดือน">
      <div className="flex items-center justify-between px-0.5 pb-1">
        <button
          onClick={() => shift(-1)}
          className="flex h-10 w-10 items-center justify-center rounded-full text-muted transition-colors active:bg-iosBg"
          aria-label="เดือนก่อน"
        >
          <Icon name="chevronLeft" size={20} />
        </button>
        <div className="text-[15px] font-bold">{thaiMonthLabel(year, month)}</div>
        <button
          onClick={() => shift(1)}
          className="flex h-10 w-10 items-center justify-center rounded-full text-muted transition-colors active:bg-iosBg"
          aria-label="เดือนถัดไป"
        >
          <Icon name="chevronRight" size={20} />
        </button>
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-muted">
        {DOW.map((d) => (
          <div key={d} className="py-1.5">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 text-center">
        {cells.map((k, i) =>
          k === null ? (
            <div key={`e${i}`} />
          ) : (
            <button
              key={k}
              onClick={() => onSelect(k)}
              aria-pressed={k === selected}
              aria-label={`${Number(k.slice(8))}${counts[k] ? ` มี ${counts[k]} นัด` : ''}`}
              className="flex min-h-[44px] flex-col items-center justify-center rounded-xl py-0.5 transition-colors active:bg-iosBg"
            >
              <span className="relative flex h-8 w-8 items-center justify-center">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-[14px] tabular-nums ${
                    k === selected
                      ? 'bg-iosBlue font-bold text-white'
                      : k === today
                        ? 'font-bold text-iosBlue ring-1 ring-inset ring-iosBlue/35'
                        : 'font-medium'
                  }`}
                >
                  {Number(k.slice(8))}
                </span>
                {counts[k] > 1 && k !== selected ? (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-iosBlue px-0.5 text-[9px] font-bold leading-none text-white">
                    {counts[k]}
                  </span>
                ) : null}
              </span>
              <span
                className={`mt-0.5 h-1 w-1 rounded-full ${counts[k] ? 'bg-iosBlue' : 'bg-transparent'}`}
                aria-hidden="true"
              />
            </button>
          ),
        )}
      </div>
    </section>
  )
}
