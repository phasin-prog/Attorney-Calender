import type { Appointment } from '../types'

const pad = (s: string) => s.padStart(2, '0')

function toStamp(date: string, time: string): string {
  const [y, m, d] = date.split('-')
  const [h, mi] = time.split(':')
  return `${y}${pad(m)}${pad(d)}T${pad(h)}${pad(mi)}00`
}

function escapeICS(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
}

export function buildICS(a: Appointment): string {
  const stamp = toStamp(a.date, a.start_time)
  const end = toStamp(a.date, a.end_time)
  const now = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'
  const summary = escapeICS(`นัดทนาย: ${a.client_name} @ ${a.court}`)
  const desc = escapeICS(
    [`งานของ: ${a.owner}`, a.room ? `ห้อง: ${a.room}` : '', a.case_no ? `คดี: ${a.case_no}` : '', a.note ?? '', a.phone ? `โทร: ${a.phone}` : '']
      .filter(Boolean)
      .join('\n'),
  )
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//LawyerAppt//TH',
    'BEGIN:VEVENT',
    `UID:${a.id}@lawyer-appt`,
    `DTSTAMP:${now}`,
    `DTSTART:${stamp}`,
    `DTEND:${end}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${desc}`,
    `LOCATION:${escapeICS(a.court + (a.room ? ` ${a.room}` : ''))}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    'DESCRIPTION:คดีกำลังจะถึง',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
}

export function downloadICS(a: Appointment): void {
  const blob = new Blob([buildICS(a)], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const el = document.createElement('a')
  el.href = url
  el.download = `นัด-${a.date}-${a.start_time.replace(':', '')}.ics`
  document.body.appendChild(el)
  el.click()
  el.remove()
  URL.revokeObjectURL(url)
}

export function gcalLink(a: Appointment): string {
  const dates = `${toStamp(a.date, a.start_time)}/${toStamp(a.date, a.end_time)}`
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: `นัดทนาย: ${a.client_name} @ ${a.court}`,
    dates,
    details: [`งานของ: ${a.owner}`, a.room ? `ห้อง: ${a.room}` : '', a.case_no ?? '', a.note ?? ''].filter(Boolean).join('\n'),
    location: a.court,
  })
  return `https://calendar.google.com/calendar/render?${q.toString()}`
}

export function appleMapsLink(court: string): string {
  return `https://maps.apple.com/?q=${encodeURIComponent(court)}`
}

export function lineShareText(a: Appointment): string {
  return [
    `📌 นัดทนาย ${a.date} ${a.start_time}-${a.end_time}`,
    `ลูกความ: ${a.client_name}${a.phone ? ` (${a.phone})` : ''}`,
    `สถานที่: ${a.court}${a.room ? ` ${a.room}` : ''}`,
    `งานของ: ${a.owner}`,
    a.case_no ? `คดี: ${a.case_no}` : '',
    a.note ? `โน้ต: ${a.note}` : '',
  ]
    .filter(Boolean)
    .join('\n')
}

export async function shareAppointment(a: Appointment): Promise<void> {
  const text = lineShareText(a)
  if (navigator.share) {
    try {
      await navigator.share({ title: 'นัดหมายทนาย', text })
      return
    } catch {
      return // ผู้ใช้กดยกเลิก
    }
  }
  await navigator.clipboard.writeText(text)
  alert('คัดลอกข้อความส่ง LINE แล้ว')
}
