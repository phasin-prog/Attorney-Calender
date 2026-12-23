import { useMemo } from 'react'
import Icon from './Icon'
import { todayStr } from '../store/useAppointments'

const DOW = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']

function fmt(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export default function CalendarStrip({
  selected,
  counts,
  onSelect,
}: {
  selected: string
  counts: Record<string, number>
  onSelect: (d: string) => void
}) {
  const today = todayStr()
  const days = useMemo(() => {
    const [y, m, d] = selected.split('-').map(Number)
    const base = new Date(y, m - 1, d)
    const start = new Date(base)
    start.setDate(base.getDate() - base.getDay()) // อาทิตย์เริ่มสัปดาห์
    return Array.from({ length: 7 }, (_, i) => {
      const t = new Date(start)
      t.setDate(start.getDate() + i)
      return t
    })
  }, [selected])

  const monthLabel = useMemo(() => {
    const [y, m] = selected.split('-').map(Number)
    return new Date(y, m - 1, 1).toLocaleDateString('th-TH', {
      month: 'long',
      year: 'numeric',
    })
  }, [selected])

  const shift = (n: number) => {
    const [y, m, d] = selected.split('-').map(Number)
    const t = new Date(y, m - 1, d + n)
    onSelect(fmt(t))
  }

  return (
    <section className="ios-card p-3" aria-label="ปฏิทินรายสัปดาห์">
      <div className="flex items-center justify-between px-0.5 pb-1">
        <button
          onClick={() => shift(-7)}
          className="flex h-11 w-11 items-center justify-center rounded-full text-muted transition-colors active:bg-iosBg"
          aria-label="สัปดาห์ก่อน"
        >
          <Icon name="chevronLeft" size={20} />
        </button>
        <div className="text-[15px] font-bold">{monthLabel}</div>
        <button
          onClick={() => shift(7)}
          className="flex h-11 w-11 items-center justify-center rounded-full text-muted transition-colors active:bg-iosBg"
          aria-label="สัปดาห์ถัดไป"
        >
          <Icon name="chevronRight" size={20} />
        </button>
      </div>
      <div className="grid grid-cols-7 text-center">
        {days.map((d) => {
          const k = fmt(d)
          const active = k === selected
          const isToday = k === today
          return (
            <button
              key={k}
              onClick={() => onSelect(k)}
              aria-pressed={active}
              aria-label={`${d.getDate()} ${monthLabel}${isToday ? ' วันนี้' : ''}`}
              className="flex min-h-[64px] flex-col items-center justify-start gap-1 rounded-xl py-1 transition-colors active:bg-iosBg"
            >
              <span className="text-[11px] font-medium text-muted">{DOW[d.getDay()]}</span>
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-full text-[15px] tabular-nums transition-colors ${
                  active
                    ? 'bg-iosBlue font-bold text-white'
                    : isToday
                      ? 'font-bold text-iosBlue ring-1 ring-inset ring-iosBlue/35'
                      : 'font-semibold text-ink'
                }`}
              >
                {d.getDate()}
              </span>
              <span
                className={`h-1.5 w-1.5 rounded-full ${counts[k] ? (active ? 'bg-iosBlue' : 'bg-iosBlue/70') : 'bg-transparent'}`}
                aria-hidden="true"
              />
            </button>
          )
        })}
      </div>
    </section>
  )
}
