import { useMemo } from 'react'
import { daysInMonth, isoDate, thaiMonthLabel } from '../lib/thai'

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
    <div className="ios-card p-3">
      <div className="flex items-center justify-between px-1 pb-2">
        <button onClick={() => shift(-1)} className="p-2 text-[22px]" aria-label="เดือนก่อน">
          ‹
        </button>
        <div className="text-[17px] font-bold">{thaiMonthLabel(year, month)}</div>
        <button onClick={() => shift(1)} className="p-2 text-[22px]" aria-label="เดือนถัดไป">
          ›
        </button>
      </div>
      <div className="grid grid-cols-7 text-center text-[12px] font-semibold text-gray-500">
        {DOW.map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 text-center">
        {cells.map((k, i) =>
          k === null ? (
            <div key={`e${i}`} />
          ) : (
            <button key={k} onClick={() => onSelect(k)} className="flex flex-col items-center py-1.5">
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-full text-[15px] ${
                  k === selected ? 'bg-iosBlue font-bold text-white' : ''
                }`}
              >
                {Number(k.slice(8))}
              </span>
              <span className="h-2 text-[9px] font-bold text-iosBlue">
                {counts[k] ? (counts[k] > 1 ? `${counts[k]}` : '●') : ''}
              </span>
            </button>
          ),
        )}
      </div>
    </div>
  )
}
