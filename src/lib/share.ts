import { SIDE_LABEL, type Appointment } from '../types'
import { thaiDateLabel, thaiFullDate, thaiTimeLabel } from './thai'

const pad = (s: string) => s.padStart(2, '0')

function toStamp(date: string, time: string): string {
  const [y, m, d] = date.split('-')
  const [h, mi] = time.split(':')
  return `${y}${pad(m)}${pad(d)}T${pad(h)}${pad(mi)}00`
}

function escapeICS(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
}

function eventBody(a: Appointment): { summary: string; desc: string } {
  const side = a.side ? ` (ฝ่าย${SIDE_LABEL[a.side]})` : ''
  const summary = `นัดทนาย: ${a.client_name}${side} @ ${a.court}`
  const desc = [
    `ลูกความ: ${a.client_name}`,
    a.side ? `ฝ่ายเรา: ${SIDE_LABEL[a.side]}` : '',
    `งานของ: ${a.owner}`,
    a.room ? `ห้อง/บัลลังก์: ${a.room}` : '',
    a.case_no ? `คดี: ${a.case_no}` : '',
    a.note ? `โน้ต: ${a.note}` : '',
  ]
    .filter(Boolean)
    .join('\n')
  return { summary, desc }
}

function vevent(a: Appointment): string {
  const stamp = toStamp(a.date, a.start_time)
  const end = toStamp(a.date, a.end_time)
  const now = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'
  const { summary, desc } = eventBody(a)
  return [
    'BEGIN:VEVENT',
    `UID:${a.id}@lawyer-appt`,
    `DTSTAMP:${now}`,
    `DTSTART:${stamp}`,
    `DTEND:${end}`,
    `SUMMARY:${escapeICS(summary)}`,
    `DESCRIPTION:${escapeICS(desc)}`,
    `LOCATION:${escapeICS(a.court + (a.room ? ` ${a.room}` : ''))}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    'DESCRIPTION:คดีกำลังจะถึง',
    'END:VALARM',
    'END:VEVENT',
  ].join('\r\n')
}

const CAL_HEAD = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LawyerAppt//TH'].join('\r\n')

export function buildICS(a: Appointment): string {
  return [CAL_HEAD, vevent(a), 'END:VCALENDAR'].join('\r\n')
}

export function buildICSAll(list: Appointment[]): string {
  return [CAL_HEAD, ...list.map(vevent), 'END:VCALENDAR'].join('\r\n')
}

function download(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const el = document.createElement('a')
  el.href = url
  el.download = filename
  document.body.appendChild(el)
  el.click()
  el.remove()
  URL.revokeObjectURL(url)
}

export function downloadICS(a: Appointment): void {
  download(`นัด-${a.date}-${a.start_time.replace(':', '')}.ics`, buildICS(a))
}

export function downloadAllICS(list: Appointment[]): void {
  download(`นัดทนาย-ทั้งหมด-${list.length}นัด.ics`, buildICSAll(list))
}

export function gcalLink(a: Appointment): string {
  const dates = `${toStamp(a.date, a.start_time)}/${toStamp(a.date, a.end_time)}`
  const { summary, desc } = eventBody(a)
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: summary,
    dates,
    details: desc,
    location: a.court,
  })
  return `https://calendar.google.com/calendar/render?${q.toString()}`
}

export function appleMapsLink(court: string): string {
  return `https://maps.apple.com/?q=${encodeURIComponent(court)}`
}

export function lineShareText(a: Appointment): string {
  return [
    `📌 นัดทนาย ${thaiDateLabel(a.date)} ${thaiTimeLabel(a.start_time)}–${thaiTimeLabel(a.end_time)}`,
    `ลูกความ: ${a.client_name}${a.side ? ` (ฝ่าย${SIDE_LABEL[a.side]})` : ''}`,
    `สถานที่: ${a.court}${a.room ? ` ${a.room}` : ''}`,
    `งานของ: ${a.owner}`,
    a.case_no ? `คดี: ${a.case_no}` : '',
    a.note ? `โน้ต: ${a.note}` : '',
    `📅 ${thaiFullDate(a.date)}`,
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
