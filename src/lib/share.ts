import type { Appointment, Side } from '../types'
import { thaiDateLabel, thaiFullDate, thaiTimeRange } from './thai'
import { partySummary } from './appointments'

const pad = (s: string) => s.padStart(2, '0')

function toStamp(date: string, time: string): string {
  const [y, m, d] = date.split('-')
  const [h, mi] = time.slice(0, 5).split(':')
  return `${y}${pad(m)}${pad(d)}T${pad(h)}${pad(mi)}00`
}

function escapeICS(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
}

function eventBody(a: Appointment): { summary: string; desc: string } {
  const parties = partySummary(a)
  const hearing = a.hearing_type?.trim()
  const summary = `นัดทนาย: ${hearing || a.client_name} @ ${a.court}`
  const desc = [
    `ศาล: ${a.court}${a.room ? ` ${a.room}` : ''}`,
    `วันที่: ${thaiFullDate(a.date)}`,
    `เวลา: ${thaiTimeRange(a.start_time, a.end_time)}`,
    a.case_no ? `เลขคดี: ${a.case_no}` : '',
    parties ? `คู่ความ: ${parties}` : '',
    hearing ? `นัดอะไร: ${hearing}` : '',
    a.note ? `Note: ${a.note}` : '',
    `งานของ: ${a.owner}`,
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
  download(`นัด-${a.date}-${a.start_time.slice(0, 5).replace(':', '')}.ics`, buildICS(a))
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
  const parties = partySummary(a, '\n')
  return [
    'นัดทนาย',
    `ศาล: ${a.court}${a.room ? ` ${a.room}` : ''}`,
    `วันที่: ${thaiDateLabel(a.date)}`,
    `เวลา: ${thaiTimeRange(a.start_time, a.end_time)}`,
    a.case_no ? `เลขคดี: ${a.case_no}` : '',
    parties,
    a.hearing_type?.trim() ? `นัดอะไร: ${a.hearing_type.trim()}` : '',
    a.note ? `Note: ${a.note}` : '',
    `งานของ: ${a.owner}`,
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

/* ---------- แชร์นัดด้วยลิงก์ / ฝังเว็บ (ไม่ต้องใช้ server) ---------- */

export interface SharedData {
  n: string // ชื่อลูกความ (ชื่อหลัก)
  d: string // วันที่
  s: string // เริ่ม
  e: string // จบ
  sd: Side
  o: string // งานของ
  c: string // ศาล
  r: string // ห้อง
  k: string // เลขคดี
  t: string // โน้ต
  h?: string // นัดอะไร
  pl?: string[] // โจทก์
  df?: string[] // จำเลย
  pe?: string[] // ผู้ร้อง
  ob?: string[] // ผู้คัดค้าน
}

/** แพ็กนัด 1 รายการเป็น base64url ใส่ในลิงก์ได้เลย */
export function encodeShare(a: Appointment): string {
  const payload: SharedData = {
    n: a.client_name,
    d: a.date,
    s: a.start_time.slice(0, 5),
    e: a.end_time.slice(0, 5),
    sd: a.side,
    o: a.owner,
    c: a.court,
    r: a.room ?? '',
    k: a.case_no ?? '',
    t: a.note ?? '',
    h: a.hearing_type ?? '',
    pl: a.plaintiffs ?? [],
    df: a.defendants ?? [],
    pe: a.petitioners ?? [],
    ob: a.objectors ?? [],
  }
  const bytes = new TextEncoder().encode(JSON.stringify(payload))
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

export function decodeShare(code: string): SharedData | null {
  try {
    let b64 = code.replaceAll('-', '+').replaceAll('_', '/')
    while (b64.length % 4) b64 += '='
    const bin = atob(b64)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    const d = JSON.parse(new TextDecoder().decode(bytes)) as SharedData
    if (!d.n || !d.d || !d.s) return null
    return d
  } catch {
    return null
  }
}

/** ลิงก์เปิดดูนัดแบบอ่านอย่างเดียว เช่น https://เว็บเรา/#/v/xxxx */
export function shareUrl(code: string): string {
  return `${location.origin}${location.pathname}#/v/${code}`
}

export function iframeSnippet(url: string): string {
  return `<iframe src="${url}" style="width:100%;height:520px;border:0;border-radius:16px" loading="lazy" title="นัดหมายทนาย"></iframe>`
}
