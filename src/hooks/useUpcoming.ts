import { useEffect, useState } from 'react'
import type { Appointment } from '../types'

export interface Upcoming {
  item: Appointment
  minsLeft: number
}

function toDate(a: Appointment): Date {
  // กันกรณีเวลาเป็น "09:00:00" (Postgres time) — ใช้เฉพาะ ชม:นาที
  return new Date(`${a.date}T${a.start_time.slice(0, 5)}:00`)
}

export function useUpcoming(items: Appointment[]): Upcoming | null {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])

  const future = items
    .filter((x) => x.status !== 'done' && x.status !== 'cancelled')
    .map((item) => ({ item, minsLeft: Math.round((toDate(item).getTime() - now) / 60000) }))
    .filter((x) => x.minsLeft >= -120)
    .sort((a, b) => a.minsLeft - b.minsLeft)[0]

  return future ?? null
}

export type NotifyResult = 'granted' | 'denied' | 'unsupported'

export function useNotifyPermission(): { granted: boolean; ask: () => Promise<NotifyResult> } {
  const [granted, setGranted] = useState(
    typeof Notification !== 'undefined' && Notification.permission === 'granted',
  )
  const ask = async (): Promise<NotifyResult> => {
    if (typeof Notification === 'undefined') return 'unsupported'
    try {
      const r = await Notification.requestPermission()
      setGranted(r === 'granted')
      return r === 'granted' ? 'granted' : 'denied'
    } catch {
      return 'denied'
    }
  }
  return { granted, ask }
}
