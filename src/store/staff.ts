import { useState } from 'react'
import { DEFAULT_STAFF } from '../data/courts'

const LS_KEY = 'lawyer-staff-v1'

function load(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(LS_KEY) ?? '[]') as string[]
    if (raw.length > 0) return raw
  } catch {
    /* ใช้ค่า default */
  }
  return [...DEFAULT_STAFF]
}

/** รายชื่อทนายในสำนักงาน เพิ่ม/ลบได้เอง ไม่ต้อง login */
export function useStaff() {
  const [staff, setStaff] = useState<string[]>(load)

  const save = (next: string[]) => {
    setStaff(next)
    localStorage.setItem(LS_KEY, JSON.stringify(next))
  }

  const addStaff = (name: string) => {
    const n = name.trim()
    if (!n || staff.includes(n)) return
    save([...staff, n])
  }

  const removeStaff = (name: string) => {
    save(staff.filter((s) => s !== name))
  }

  return { staff, addStaff, removeStaff }
}
