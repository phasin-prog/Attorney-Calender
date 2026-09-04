import { useEffect, useState } from 'react'
import type { Appointment } from '../types'

export interface Upcoming {
  item: Appointment
  minsLeft: number
}

function toDate(a: Appointment): Date {
  return new Date(`${a.date}T${a.start_time}:00`)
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

export function useNotifyPermission(): { granted: boolean; ask: () => Promise<void> } {
  const [granted, setGranted] = useState(
    typeof Notification !== 'undefined' && Notification.permission === 'granted',
  )
  const ask = async () => {
    if (typeof Notification === 'undefined') return
    const r = await Notification.requestPermission()
    setGranted(r === 'granted')
  }
  return { granted, ask }
}
