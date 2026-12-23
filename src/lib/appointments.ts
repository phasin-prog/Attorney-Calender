import type { Appointment, Side } from '../types'

export type PartyKey = 'plaintiffs' | 'defendants' | 'petitioners' | 'objectors'

export interface AppointmentParties {
  plaintiffs: string[]
  defendants: string[]
  petitioners: string[]
  objectors: string[]
}

export interface AppointmentPartyInfo extends AppointmentParties {
  /** ข้อมูลเก่าที่มีแค่ client_name และไม่มีฝ่ายระบุ — ใช้แสดงแทนคู่ความ */
  legacyName: string
}

export const PARTY_LABEL: Record<PartyKey, string> = {
  plaintiffs: 'โจทก์',
  defendants: 'จำเลย',
  petitioners: 'ผู้ร้อง',
  objectors: 'ผู้คัดค้าน',
}

/** ทำความสะอาดรายชื่อ: ตัดช่องว่าง ซ้ำ และค่าว่าง */
export function cleanNames(list: unknown): string[] {
  if (!Array.isArray(list)) return []
  const out: string[] = []
  for (const item of list) {
    const v = String(item ?? '').trim()
    if (v && !out.includes(v)) out.push(v)
  }
  return out
}

/** แปลงข้อความที่พิมพ์ (คั่นด้วย comma หรือขึ้นบรรทัดใหม่) เป็นรายชื่อหลายคน */
export function parseNames(text: string): string[] {
  return cleanNames(text.split(/[,\n]/))
}

/**
 * ดึงรายชื่อคู่ความของนัดหมาย — รองรับข้อมูลเก่าที่มีแค่ client_name
 * (ถ้าไม่เคยมีฝ่าย จะคืน legacyName เพื่อแสดงเป็น "ลูกความ" โดยไม่เดาว่าเป็นโจทก์/จำเลย)
 */
export function getAppointmentParties(
  a: Pick<Appointment, 'client_name' | 'side' | 'plaintiffs' | 'defendants' | 'petitioners' | 'objectors'>,
): AppointmentPartyInfo {
  const plaintiffs = cleanNames(a.plaintiffs)
  const defendants = cleanNames(a.defendants)
  const petitioners = cleanNames(a.petitioners)
  const objectors = cleanNames(a.objectors)
  const hasStructured = plaintiffs.length + defendants.length + petitioners.length + objectors.length > 0
  if (hasStructured) {
    return { plaintiffs, defendants, petitioners, objectors, legacyName: '' }
  }
  const legacy = (a.client_name ?? '').trim()
  if (!legacy) return { plaintiffs, defendants, petitioners, objectors, legacyName: '' }
  if (a.side === 'defendant') return { plaintiffs, defendants: [legacy], petitioners, objectors, legacyName: '' }
  if (a.side === 'plaintiff') return { plaintiffs: [legacy], defendants, petitioners, objectors, legacyName: '' }
  return { plaintiffs, defendants, petitioners, objectors, legacyName: legacy }
}

/** รายการคู่ความที่ต้องแสดง เรียงตามลำดับ โจทก์ → จำเลย → ผู้ร้อง → ผู้คัดค้าน */
export function partyRows(a: Appointment): { key: PartyKey | 'legacy'; label: string; names: string[] }[] {
  const p = getAppointmentParties(a)
  const rows: { key: PartyKey | 'legacy'; label: string; names: string[] }[] = []
  if (p.plaintiffs.length) rows.push({ key: 'plaintiffs', label: PARTY_LABEL.plaintiffs, names: p.plaintiffs })
  if (p.defendants.length) rows.push({ key: 'defendants', label: PARTY_LABEL.defendants, names: p.defendants })
  if (p.petitioners.length) rows.push({ key: 'petitioners', label: PARTY_LABEL.petitioners, names: p.petitioners })
  if (p.objectors.length) rows.push({ key: 'objectors', label: PARTY_LABEL.objectors, names: p.objectors })
  if (p.legacyName && rows.length === 0) rows.push({ key: 'legacy', label: 'ลูกความ', names: [p.legacyName] })
  return rows
}

/** ข้อความสรุปคู่ความสำหรับแสดงในรายการ/แชร์ */
export function partySummary(a: Appointment, sep = ' · '): string {
  return partyRows(a)
    .map((r) => `${r.label}: ${r.names.join(', ')}`)
    .join(sep)
}

/** ชื่อหลักที่ใช้เก็บใน client_name (คอลัมน์เดิม) — เลือกตามฝ่ายของเราเป็นหลัก */
export function deriveClientName(parties: AppointmentParties, side: Side, fallback = ''): string {
  const pick = (names: string[]) => names.join(', ')
  if (side === 'defendant' && parties.defendants.length) return pick(parties.defendants)
  if (side === 'plaintiff' && parties.plaintiffs.length) return pick(parties.plaintiffs)
  if (parties.plaintiffs.length) return pick(parties.plaintiffs)
  if (parties.defendants.length) return pick(parties.defendants)
  if (parties.petitioners.length) return pick(parties.petitioners)
  if (parties.objectors.length) return pick(parties.objectors)
  return fallback.trim()
}

/** หัวข้อสั้นของนัด: ใช้ "นัดอะไร" ก่อน ถ้าไม่มีค่อยใช้ชื่อลูกความ */
export function appointmentTitle(a: Appointment): string {
  return (a.hearing_type ?? '').trim() || a.client_name.trim() || 'นัดหมาย'
}

/** ตัวเลือก "นัดอะไร" ที่พบบ่อย */
export const HEARING_SUGGESTIONS = [
  'นัดฟังคำพิพากษา',
  'นัดสืบพยาน',
  'นัดไกล่เกลี่ย',
  'นัดสอบคำให้การ',
  'นัดตรวจพยานหลักฐาน',
  'นัดพร้อม',
  'นัดไต่สวนมูลฟ้อง',
  'นัดชี้สองสถาน',
]
