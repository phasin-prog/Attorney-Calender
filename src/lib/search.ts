import type { Appointment } from '../types'
import { supabase } from './supabase'
import { cleanNames } from './appointments'

const SEARCH_TIMEOUT_MS = 6000

/**
 * ค้นหานัดฝั่งเซิร์ฟเวอร์ (RPC search_appointments) — ใช้หาเรื่องเก่าที่อยู่นอกช่วง 180 วันที่โหลดในเครื่อง
 * คืน null ถ้ายังไม่ได้รัน SQL/ออฟไลน์ เพื่อให้ caller ใช้ผลค้นในเครื่องต่อได้
 */
export async function searchRemote(q: string): Promise<Appointment[] | null> {
  if (!supabase) return null
  const query = q.trim()
  if (!query) return null
  const req = Promise.resolve(supabase.rpc('search_appointments', { q: query, lim: 50 }))
    .then(({ data, error }) => {
      if (error || !Array.isArray(data)) return null
      return (data as Appointment[]).map((r) => ({
        ...r,
        start_time: String(r.start_time ?? '').slice(0, 5),
        end_time: String(r.end_time ?? '').slice(0, 5),
        side: r.side ?? '',
        hearing_type: r.hearing_type ?? '',
        plaintiffs: cleanNames(r.plaintiffs),
        defendants: cleanNames(r.defendants),
        petitioners: cleanNames(r.petitioners),
        objectors: cleanNames(r.objectors),
      }))
    })
    .catch(() => null)
  const timeout = new Promise<null>((resolve) => {
    setTimeout(() => resolve(null), SEARCH_TIMEOUT_MS)
  })
  return Promise.race([req, timeout])
}
