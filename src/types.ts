export type Status = 'pending' | 'confirmed' | 'done' | 'cancelled'

/** ฝ่ายของลูกความเรา */
export type Side = '' | 'plaintiff' | 'defendant'

export const SIDE_LABEL: Record<Side, string> = {
  '': 'ไม่ระบุ',
  plaintiff: 'โจทก์',
  defendant: 'จำเลย',
}

export interface Appointment {
  id: string
  /** ชื่อหลักสำหรับแสดงในรายการสั้น/ค้นหา (derive จากรายชื่อคู่ความตามฝ่ายของเรา) */
  client_name: string
  date: string // yyyy-mm-dd (ค.ศ.)
  start_time: string // HH:mm
  end_time: string // HH:mm
  side: Side // ฝ่ายเราเป็นโจทก์/จำเลย
  owner: string // งานของใคร (ไม่ต้อง login)
  court: string
  room?: string
  case_no?: string
  /** นัดอะไร เช่น นัดสืบพยาน / นัดฟังคำพิพากษา */
  hearing_type?: string
  /** ชื่อโจทก์ (ได้มากกว่า 1 คน) */
  plaintiffs?: string[]
  /** ชื่อจำเลย (ได้มากกว่า 1 คน) */
  defendants?: string[]
  /** ชื่อผู้ร้อง (ได้มากกว่า 1 คน) */
  petitioners?: string[]
  /** ชื่อผู้คัดค้าน (ได้มากกว่า 1 คน) */
  objectors?: string[]
  note?: string
  status: Status
  created_at: string
}

export interface NewAppointment
  extends Omit<Appointment, 'id' | 'created_at'> {}

/* ---------- ระบบฐานข้อมูลคดี ---------- */

export type CaseStatus = 'active' | 'pending' | 'closed'
export type CaseCourtLevel = 'first_instance' | 'appeal' | 'supreme'
export type CaseOurRole = 'plaintiff_lawyer' | 'defendant_lawyer' | 'other'
export type CaseProcedure = 'civil' | 'criminal'

export interface CaseNoteEntry {
  id: string
  content: string
  created_by: string
  created_by_name: string
  created_at: string
}

export interface LegalCase {
  id: string
  case_number: string
  case_year: number // พ.ศ.
  category: string // อักษรย่อ เช่น พ. / อ. / ร.
  court: string
  court_level: CaseCourtLevel
  our_role: CaseOurRole
  plaintiff_name: string
  defendant_name: string
  responsible: string // ชื่อทนายผู้รับผิดชอบ
  status: CaseStatus
  procedure_type?: CaseProcedure // คดีแพ่ง / คดีอาญา
  stage?: string // key ของขั้นตอนปัจจุบันใน caseStages
  notes: string
  case_notes: CaseNoteEntry[]
  client_phone?: string
  client_contact_name?: string
  created_at: string
  updated_at?: string
  deleted_at?: string | null
}

export type NewLegalCase = Omit<
  LegalCase,
  'id' | 'created_at' | 'updated_at' | 'deleted_at' | 'case_notes' | 'notes'
> & { notes?: string }
