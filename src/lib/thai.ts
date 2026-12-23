/** ตัวช่วยภาษาไทย: เดือน, พ.ศ., เวลา */

export const THAI_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
]

export const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
]

export const THAI_DAYS = [
  'อาทิตย์',
  'จันทร์',
  'อังคาร',
  'พุธ',
  'พฤหัสบดี',
  'ศุกร์',
  'เสาร์',
]

export const toBE = (adYear: number): number => adYear + 543
export const toAD = (beYear: number): number => beYear - 543

/** "2026-09-04" -> "4 กันยายน 2569" */
export function thaiDateLabel(date: string, short = false): string {
  const [y, m, d] = date.split('-').map(Number)
  if (!y || !m || !d) return date
  const mon = short ? THAI_MONTHS_SHORT[m - 1] : THAI_MONTHS[m - 1]
  return `${d} ${mon} ${toBE(y)}`
}

/** "2026-09-04" -> "วันศุกร์ที่ 4 กันยายน 2569" */
export function thaiFullDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  if (!y || !m || !d) return date
  const dow = THAI_DAYS[new Date(y, m - 1, d).getDay()]
  return `วัน${dow}ที่ ${thaiDateLabel(date)}`
}

/** "09:30" / "09:30:00" -> "09.30" (ไม่แสดงวินาที) */
function dotTime(t: string): string {
  const m = String(t ?? '').trim().match(/^(\d{1,2}):(\d{2})/)
  if (!m) return String(t ?? '').replace(':', '.')
  return `${m[1].padStart(2, '0')}.${m[2]}`
}

/** "09:30" / "09:30:00" -> "09.30 น." (24 ชม. แบบไทย — รองรับเวลาจาก Postgres ที่มีวินาที) */
export function thaiTimeLabel(t: string): string {
  return `${dotTime(t)} น.`
}

/** "09:30", "10:00" -> "09.30 – 10.00 น." (ตัดวินาทีทิ้งเสมอ) */
export function thaiTimeRange(start: string, end: string): string {
  return `${dotTime(start)} – ${dotTime(end)} น.`
}

/** "09:30" -> "9 โมงเช้า 30 นาที" | "13:00" -> "บ่ายโมง" */
export function thaiTimeWords(t: string): string {
  const [hs, ms] = t.split(':')
  const h = Number(hs)
  const m = Number(ms)
  if (Number.isNaN(h)) return t
  let word: string
  if (h === 0) word = 'เที่ยงคืน'
  else if (h <= 5) word = `ตี ${h}`
  else if (h <= 10) word = `${h} โมงเช้า`
  else if (h === 11) word = '11 โมงเช้า'
  else if (h === 12) word = 'เที่ยงวัน'
  else if (h === 13) word = 'บ่ายโมง'
  else if (h <= 15) word = `บ่าย ${h - 12} โมง`
  else if (h <= 18) word = `${h - 12} โมงเย็น`
  else word = `${h - 18} ทุ่ม`
  if (m > 0) word += ` ${m} นาที`
  return word
}

/** "2026-09" -> "กันยายน 2569" */
export function thaiMonthLabel(y: number, m: number): string {
  return `${THAI_MONTHS[m - 1]} ${toBE(y)}`
}

export function daysInMonth(y: number, m: number): number {
  return new Date(y, m, 0).getDate()
}

const p2 = (n: number) => String(n).padStart(2, '0')
export const isoDate = (y: number, m: number, d: number) =>
  `${y}-${p2(m)}-${p2(d)}`
