/** ดึงเบอร์โทรไทยที่โทรได้จากข้อความในฐานข้อมูลศาล (เช่น "0 7566 3818 - 19" → "075663818") */
export function extractPhone(tel?: string): string {
  if (!tel) return ''
  const stripped = tel
    .replace(/\([^)]*\)/g, ' ')
    .split(/\s+[-–]\s+/)[0]
  const digits = stripped.replace(/\D/g, '')
  if (digits.length >= 9 && digits.length <= 10 && digits.startsWith('0')) return digits
  const match = tel.match(/0[\d\s()-]{7,}\d/)
  if (match) {
    const d = match[0].replace(/\D/g, '')
    if (d.length >= 9 && d.length <= 10) return d
  }
  return ''
}
