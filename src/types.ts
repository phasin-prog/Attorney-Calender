export type Status = 'pending' | 'confirmed' | 'done' | 'cancelled'

export interface Appointment {
  id: string
  client_name: string
  phone?: string
  date: string // yyyy-mm-dd
  start_time: string // HH:mm
  end_time: string // HH:mm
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
