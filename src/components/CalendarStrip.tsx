import { useMemo } from 'react'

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
    <div className="ios-card p-3">
      <div className="flex items-center justify-between px-1 pb-2">
        <button onClick={() => shift(-7)} className="p-2 text-[20px]" aria-label="สัปดาห์ก่อน">
          ‹
        </button>
        <div className="text-[17px] font-bold">{monthLabel}</div>
        <button onClick={() => shift(7)} className="p-2 text-[20px]" aria-label="สัปดาห์ถัดไป">
          ›
        </button>
      </div>
      <div className="grid grid-cols-7 text-center">
        {days.map((d) => {
          const k = fmt(d)
          const active = k === selected
          return (
            <button key={k} onClick={() => onSelect(k)} className="flex flex-col items-center gap-1 py-1">
              <span className="text-[12px] text-gray-500">{DOW[d.getDay()]}</span>
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-full text-[16px] ${
                  active ? 'bg-iosBlue font-bold text-white' : 'font-medium'
                }`}
              >
                {d.getDate()}
              </span>
              <span className="h-1.5 text-iosBlue">{counts[k] ? '●' : ''}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
