import { THAI_MONTHS, daysInMonth, isoDate, toBE } from '../lib/thai'

/** ช่องเลือก วัน / เดือน / ปี (พ.ศ.) แยกกัน อยู่เหนือช่องเวลา */
export default function ThaiDateField({
  value,
  onChange,
}: {
  value: string // yyyy-mm-dd
  onChange: (v: string) => void
}) {
  const [y, m, d] = value.split('-').map(Number)
  const yearAD = new Date().getFullYear()
  const yearsBE = Array.from({ length: 8 }, (_, i) => toBE(yearAD) - 1 + i)

  const set = (ny: number, nm: number, nd: number) => {
    const max = daysInMonth(ny, nm)
    onChange(isoDate(ny, nm, Math.min(nd, max)))
  }

  return (
    <div className="grid grid-cols-3 gap-2">
      <select
        className="ios-input"
        value={d}
        onChange={(e) => set(y, m, Number(e.target.value))}
        aria-label="วัน"
      >
        {Array.from({ length: daysInMonth(y, m) }, (_, i) => i + 1).map((v) => (
          <option key={v} value={v}>
            {v}
          </option>
        ))}
      </select>
      <select
        className="ios-input"
        value={m}
        onChange={(e) => set(y, Number(e.target.value), d)}
        aria-label="เดือน"
      >
        {THAI_MONTHS.map((name, i) => (
          <option key={name} value={i + 1}>
            {name}
          </option>
        ))}
      </select>
      <select
        className="ios-input"
        value={toBE(y)}
        onChange={(e) => set(Number(e.target.value) - 543, m, d)}
        aria-label="ปี พ.ศ."
      >
        {yearsBE.map((v) => (
          <option key={v} value={v}>
            {v}
          </option>
        ))}
      </select>
    </div>
  )
}
