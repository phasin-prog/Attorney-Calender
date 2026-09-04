import { create } from 'zustand'
import type { Appointment, NewAppointment } from '../types'
import { supabase } from '../lib/supabase'

const LS_KEY = 'lawyer-appts-v1'

function loadLocal(): Appointment[] {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) ?? '[]') as Appointment[]
  } catch {
    return []
  }
}

function saveLocal(list: Appointment[]): void {
  localStorage.setItem(LS_KEY, JSON.stringify(list))
}

const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`

interface State {
  items: Appointment[]
  loaded: boolean
  fetchAll: () => Promise<void>
  add: (d: NewAppointment) => Promise<Appointment>
  update: (id: string, d: NewAppointment) => Promise<void>
  remove: (id: string) => Promise<void>
  toggleDone: (id: string) => Promise<void>
}

export const useAppointments = create<State>((set, get) => ({
  items: loadLocal(),
  loaded: false,
  fetchAll: async () => {
    if (!supabase) {
      set({ loaded: true })
      return
    }
    const { data } = await supabase
      .from('appointments')
      .select('*')
      .order('date', { ascending: true })
      .order('start_time', { ascending: true })
      .limit(500)
    if (data) {
      const list = (data as Appointment[]).map((r) => ({ ...r, side: r.side ?? '' }))
      set({ items: list, loaded: true })
      saveLocal(list)
    } else {
      set({ loaded: true })
    }
  },
  add: async (d) => {
    const row: Appointment = {
      ...d,
      id: uid(),
      created_at: new Date().toISOString(),
    }
    const next = [...get().items, row].sort((a, b) =>
      (a.date + a.start_time).localeCompare(b.date + b.start_time),
    )
    set({ items: next })
    saveLocal(next)
    if (supabase) {
      await supabase.from('appointments').insert({
        id: row.id,
        client_name: row.client_name,
        date: row.date,
        start_time: row.start_time,
        end_time: row.end_time,
        side: row.side,
        owner: row.owner,
        court: row.court,
        room: row.room,
        case_no: row.case_no,
        note: row.note,
        status: row.status,
      })
    }
    return row
  },
  update: async (id, d) => {
    const next = get()
      .items.map((x) => (x.id === id ? { ...x, ...d } : x))
      .sort((a, b) => (a.date + a.start_time).localeCompare(b.date + b.start_time))
    set({ items: next })
    saveLocal(next)
    if (supabase) {
      await supabase
        .from('appointments')
        .update({
          client_name: d.client_name,
          date: d.date,
          start_time: d.start_time,
          end_time: d.end_time,
          side: d.side,
          owner: d.owner,
          court: d.court,
          room: d.room,
          case_no: d.case_no,
          note: d.note,
          status: d.status,
        })
        .eq('id', id)
    }
  },
  remove: async (id) => {    const next = get().items.filter((x) => x.id !== id)
    set({ items: next })
    saveLocal(next)
    if (supabase) await supabase.from('appointments').delete().eq('id', id)
  },
  toggleDone: async (id) => {
    const next: Appointment[] = get().items.map((x) =>
      x.id === id ? { ...x, status: (x.status === 'done' ? 'confirmed' : 'done') as Appointment['status'] } : x,
    )
    set({ items: next })
    saveLocal(next)
    const row = next.find((x) => x.id === id)
    if (supabase && row)
      await supabase.from('appointments').update({ status: row.status }).eq('id', id)
  },
}))

export function todayStr(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
