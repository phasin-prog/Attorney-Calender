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
  client_name: string
  date: string // yyyy-mm-dd (ค.ศ.)
  start_time: string // HH:mm
  end_time: string // HH:mm
  side: Side // ฝ่ายเราเป็นโจทก์/จำเลย
  owner: string // งานของใคร (ไม่ต้อง login)
  court: string
  room?: string
  case_no?: string
  note?: string
  status: Status
  created_at: string
}

export interface NewAppointment
  extends Omit<Appointment, 'id' | 'created_at'> {}
