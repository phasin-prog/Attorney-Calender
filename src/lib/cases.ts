import type { Appointment, CaseCourtLevel, CaseOurRole, CaseStatus, LegalCase } from '../types'
import { partyRows } from './appointments'

export const CASE_STATUS_LABEL: Record<CaseStatus, string> = {
  active: 'ดำเนินอยู่',
  pending: 'รอพิจารณา',
  closed: 'เสร็จสิ้น',
}

export const COURT_LEVEL_LABEL: Record<CaseCourtLevel, string> = {
  first_instance: 'ศาลชั้นต้น',
  appeal: 'ศาลอุทธรณ์',
  supreme: 'ศาลฎีกา',
}

export const OUR_ROLE_LABEL: Record<CaseOurRole, string> = {
  plaintiff_lawyer: 'ทนายโจทก์',
  defendant_lawyer: 'ทนายจำเลย',
  other: 'อื่น ๆ',
}

export function formatCaseNumber(c: Pick<LegalCase, 'category' | 'case_number' | 'case_year'>): string {
  const num = c.case_number.trim()
  const cat = c.category.trim()
  return `${cat ? `${cat} ` : ''}${num}/${c.case_year}`
}

/** ชื่อลูกความหลักของคดี (ใช้เติมฟอร์มนัด / แสดงผล) */
export function caseClientName(c: LegalCase): string {
  if (c.our_role === 'defendant_lawyer') return c.defendant_name || c.plaintiff_name
  return c.plaintiff_name || c.defendant_name
}

/** นัดหมายที่เกี่ยวข้องกับคดีนี้ (จับคู่จากเลขคดี หรือชื่อลูกความ) */
export function linkedAppointments(c: LegalCase, appointments: Appointment[]): Appointment[] {
  const formatted = formatCaseNumber(c).toLowerCase()
  const plaintiff = c.plaintiff_name.trim().toLowerCase()
  const defendant = c.defendant_name.trim().toLowerCase()
  return appointments.filter((a) => {
    if (a.status === 'cancelled') return false
    const caseNo = (a.case_no ?? '').trim().toLowerCase()
    if (caseNo && (caseNo === formatted || caseNo === c.case_number.trim().toLowerCase())) return true
    if (!caseNo) {
      const names = partyRows(a).flatMap((r) => r.names)
      names.push(a.client_name)
      for (const raw of names) {
        const name = raw.trim().toLowerCase()
        if (!name) continue
        if (plaintiff && (name === plaintiff || name.includes(plaintiff) || plaintiff.includes(name))) return true
        if (defendant && (name === defendant || name.includes(defendant) || defendant.includes(name))) return true
      }
    }
    return false
  })
}
