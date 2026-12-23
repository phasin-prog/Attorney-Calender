import { create } from 'zustand'
import type { CaseNoteEntry, LegalCase, NewLegalCase } from '../types'
import { supabase } from '../lib/supabase'
import { useAuth } from './useAuth'
import { describeError } from '../lib/errors'

const LS_KEY = 'lawyer-cases-v1'
const OUTBOX_KEY = 'lawyer-cases-outbox-v1'
const TIMEOUT_MS = 8000

function loadLocal(): LegalCase[] {
  try {
    const raw = JSON.parse(localStorage.getItem(LS_KEY) ?? '[]')
    if (Array.isArray(raw)) return raw as LegalCase[]
  } catch {
    /* ignore */
  }
  return []
}

function saveLocal(list: LegalCase[]): void {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(list))
  } catch {
    /* ignore */
  }
}

const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`

type Op =
  | { type: 'upsert'; row: LegalCase; v: number; at?: number }
  | { type: 'delete'; v: number; at?: number; label?: string }

export interface CaseQueueEntry {
  id: string
  kind: 'upsert' | 'delete'
  title: string
  at: number
}

function loadOutbox(): Record<string, Op> {
  try {
    const raw = JSON.parse(localStorage.getItem(OUTBOX_KEY) ?? '{}')
    return raw && typeof raw === 'object' ? (raw as Record<string, Op>) : {}
  } catch {
    return {}
  }
}

let outbox: Record<string, Op> = loadOutbox()
let opSeq = Date.now()
let flushing = false
let retryTimer: ReturnType<typeof setTimeout> | null = null
let retryDelay = 1500
let fetchInFlight: Promise<void> | null = null
/** ตรวจว่ามีคอลัมน์ procedure_type/stage หรือยัง (ถ้าผู้ใช้ยังไม่รัน SQL ซ้ำ จะยังซิงก์ได้) */
let hasProcedureColumns = true

function saveOutbox(): void {
  try {
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox))
  } catch {
    /* ignore */
  }
}

function withTimeout<T>(q: PromiseLike<T>, ms = TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('หมดเวลารอเซิร์ฟเวอร์')), ms)
    Promise.resolve(q).then(
      (v) => {
        clearTimeout(t)
        resolve(v)
      },
      (e) => {
        clearTimeout(t)
        reject(e)
      },
    )
  })
}

function isMissingTable(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const e = error as { code?: string; message?: string }
  if (e.code === '42P01' || e.code === 'PGRST205') return true
  return /could not find the table|relation .*legal_cases.* does not exist/i.test(e.message ?? '')
}

function normalize(r: LegalCase): LegalCase {
  return {
    ...r,
    procedure_type: r.procedure_type === 'criminal' ? 'criminal' : 'civil',
    stage: r.stage ?? '',
    case_notes: Array.isArray(r.case_notes) ? r.case_notes : [],
    notes: r.notes ?? '',
    client_phone: r.client_phone ?? '',
    client_contact_name: r.client_contact_name ?? '',
  }
}

function isMissingProcedureColumn(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const e = error as { code?: string; message?: string }
  if (e.code !== '42703' && e.code !== 'PGRST204') return false
  return /procedure_type|stage/i.test(e.message ?? '')
}

function toRow(row: LegalCase, includeProcedure = true) {
  return {
    id: row.id,
    case_number: row.case_number,
    case_year: row.case_year,
    category: row.category,
    court: row.court,
    court_level: row.court_level,
    our_role: row.our_role,
    plaintiff_name: row.plaintiff_name,
    defendant_name: row.defendant_name,
    responsible: row.responsible,
    status: row.status,
    ...(includeProcedure
      ? { procedure_type: row.procedure_type ?? 'civil', stage: row.stage ?? '' }
      : {}),
    notes: row.notes,
    case_notes: row.case_notes,
    client_phone: row.client_phone ?? '',
    client_contact_name: row.client_contact_name ?? '',
    created_at: row.created_at,
    updated_at: row.updated_at ?? new Date().toISOString(),
  }
}

function applyOutbox(map: Map<string, LegalCase>): Map<string, LegalCase> {
  for (const [id, op] of Object.entries(outbox)) {
    if (op.type === 'delete') map.delete(id)
    else map.set(id, op.row)
  }
  return map
}

function mergeCloud(current: LegalCase[], rows: LegalCase[]): LegalCase[] {
  const map = new Map(current.map((c) => [c.id, c]))
  for (const r of rows) {
    if (!r.deleted_at) map.set(r.id, normalize(r))
  }
  applyOutbox(map)
  return [...map.values()].sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))
}

function scheduleFlush(delay: number): void {
  if (!supabase || !useAuth.getState().session) return
  if (flushing || retryTimer !== null) return
  retryTimer = setTimeout(() => {
    retryTimer = null
    void flush()
  }, delay)
}

async function flush(): Promise<void> {
  if (!supabase || !useAuth.getState().session || flushing) return
  const client = supabase
  flushing = true
  useCases.setState({ syncing: true })
  try {
    for (;;) {
      const entry = Object.entries(outbox)[0]
      if (!entry) break
      const [id, op] = entry
      let res =
        op.type === 'delete'
          ? await withTimeout(
              client
                .from('legal_cases')
                .update({ deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
                .eq('id', id),
            )
          : await withTimeout(
              client.from('legal_cases').upsert({ ...toRow(op.row, hasProcedureColumns), deleted_at: null }),
            )
      if (op.type === 'upsert' && res.error && hasProcedureColumns && isMissingProcedureColumn(res.error)) {
        // ยังไม่ได้รัน cases_schema.sql ใหม่ → ส่งเฉพาะคอลัมน์เดิมก่อน
        hasProcedureColumns = false
        res = await withTimeout(
          client.from('legal_cases').upsert({ ...toRow(op.row, false), deleted_at: null }),
        )
      }
      if (res.error) {
        if (isMissingTable(res.error)) {
          useCases.setState({ error: 'TABLE_MISSING' })
          break
        }
        throw res.error
      }
      if (outbox[id]?.v === op.v) {
        delete outbox[id]
        saveOutbox()
      }
    }
    retryDelay = 1500
  } catch (e) {
    useCases.setState({ error: describeError(e, 'ซิงก์คดีไม่สำเร็จ') })
    const delay = retryDelay
    retryDelay = Math.min(retryDelay * 2, 30000)
    if (retryTimer !== null) clearTimeout(retryTimer)
    retryTimer = setTimeout(() => {
      retryTimer = null
      void flush()
    }, delay)
  } finally {
    flushing = false
    useCases.setState({ syncing: false, pending: Object.keys(outbox).length })
  }
}

function retryNow(): void {
  if (!supabase) return
  if (!useAuth.getState().session) {
    useCases.setState({ error: null })
    return
  }
  retryDelay = 1500
  if (retryTimer !== null) {
    clearTimeout(retryTimer)
    retryTimer = null
  }
  void flush()
}

function enqueue(id: string, op: Op): void {
  outbox[id] = op
  saveOutbox()
  useCases.setState({ pending: Object.keys(outbox).length })
  scheduleFlush(30)
}

/** รายการคดีที่ยังรอซิงก์ในเครื่อง (สำหรับแผงคิวออฟไลน์) */
export function getCaseQueue(): CaseQueueEntry[] {
  return Object.entries(outbox)
    .map(([id, op]) => ({
      id,
      kind: op.type,
      title:
        op.type === 'upsert'
          ? `${op.row.category || 'คดี'} ${op.row.case_number || '-'}${
              op.row.case_year ? `/${op.row.case_year}` : ''
            }`
          : (op.label ?? 'คดีที่ถูกลบ'),
      at: op.at ?? op.v,
    }))
    .sort((a, b) => b.at - a.at)
}

interface State {
  cases: LegalCase[]
  loaded: boolean
  pending: number
  syncing: boolean
  error: string | null
  fetchCases: () => Promise<void>
  addCase: (d: NewLegalCase) => Promise<LegalCase>
  updateCase: (id: string, patch: Partial<NewLegalCase>) => Promise<void>
  removeCase: (id: string) => Promise<void>
  restoreCase: (row: LegalCase) => Promise<void>
  addNote: (caseId: string, content: string, authorName: string) => Promise<void>
  retrySync: () => void
}

export const useCases = create<State>((set, get) => ({
  cases: loadLocal(),
  loaded: false,
  pending: Object.keys(outbox).length,
  syncing: false,
  error: null,
  fetchCases: () => {
    if (fetchInFlight) return fetchInFlight
    const run = async () => {
      if (!supabase) {
        set({ loaded: true })
        return
      }
      try {
        const { data, error } = await withTimeout(
          supabase
            .from('legal_cases')
            .select('*')
            .is('deleted_at', null)
            .order('created_at', { ascending: false })
            .limit(1000),
        )
        if (error) throw error
        const rows = (data ?? []) as LegalCase[]
        const list = mergeCloud(get().cases, rows)
        set({ cases: list, loaded: true, error: null })
        saveLocal(list)
        if (Object.keys(outbox).length > 0) retryNow()
      } catch (e) {
        const missing = isMissingTable(e)
        set({
          loaded: true,
          error: missing ? 'TABLE_MISSING' : describeError(e, 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'),
        })
      }
    }
    const p = run().finally(() => {
      fetchInFlight = null
    })
    fetchInFlight = p
    return p
  },
  addCase: async (d) => {
    const now = new Date().toISOString()
    const row: LegalCase = {
      ...d,
      procedure_type: d.procedure_type ?? 'civil',
      stage: d.stage ?? '',
      notes: d.notes ?? '',
      case_notes: [],
      client_phone: d.client_phone ?? '',
      client_contact_name: d.client_contact_name ?? '',
      id: uid(),
      created_at: now,
      updated_at: now,
      deleted_at: null,
    }
    const next = [row, ...get().cases]
    set({ cases: next })
    saveLocal(next)
    if (supabase) enqueue(row.id, { type: 'upsert', row, v: ++opSeq, at: Date.now() })
    return row
  },
  updateCase: async (id, patch) => {
    const current = get().cases.find((c) => c.id === id)
    if (!current) return
    const updated: LegalCase = { ...current, ...patch, updated_at: new Date().toISOString() }
    const next = get().cases.map((c) => (c.id === id ? updated : c))
    set({ cases: next })
    saveLocal(next)
    if (supabase) enqueue(id, { type: 'upsert', row: updated, v: ++opSeq, at: Date.now() })
  },
  removeCase: async (id) => {
    const row = get().cases.find((c) => c.id === id)
    const next = get().cases.filter((c) => c.id !== id)
    set({ cases: next })
    saveLocal(next)
    if (supabase) {
      enqueue(id, {
        type: 'delete',
        v: ++opSeq,
        at: Date.now(),
        label: row
          ? `${row.category || 'คดี'} ${row.case_number || '-'}${row.case_year ? `/${row.case_year}` : ''}`
          : undefined,
      })
    }
  },
  restoreCase: async (row) => {
    const restored: LegalCase = { ...row, updated_at: new Date().toISOString() }
    const exists = get().cases.some((c) => c.id === row.id)
    const next = (exists ? get().cases.map((c) => (c.id === row.id ? restored : c)) : [restored, ...get().cases]).sort(
      (a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''),
    )
    set({ cases: next })
    saveLocal(next)
    if (supabase) enqueue(row.id, { type: 'upsert', row: restored, v: ++opSeq, at: Date.now() })
  },
  addNote: async (caseId, content, authorName) => {
    const current = get().cases.find((c) => c.id === caseId)
    if (!current || !content.trim()) return
    const entry: CaseNoteEntry = {
      id: uid(),
      content: content.trim(),
      created_by: authorName,
      created_by_name: authorName,
      created_at: new Date().toISOString(),
    }
    const updated: LegalCase = {
      ...current,
      case_notes: [entry, ...(current.case_notes ?? [])],
      updated_at: new Date().toISOString(),
    }
    const next = get().cases.map((c) => (c.id === caseId ? updated : c))
    set({ cases: next })
    saveLocal(next)
    if (supabase) enqueue(caseId, { type: 'upsert', row: updated, v: ++opSeq, at: Date.now() })
  },
  retrySync: retryNow,
}))

type Channel = ReturnType<NonNullable<typeof supabase>['channel']>
let realtimeChannel: Channel | null = null

/** รับการเปลี่ยนแปลงคดีจากเครื่องอื่นแบบ Realtime */
export function subscribeCasesRealtime(): () => void {
  const client = supabase
  if (!client || realtimeChannel) return () => {}
  realtimeChannel = client
    .channel('legal-cases-sync')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'legal_cases' }, (payload) => {
      const current = useCases.getState().cases
      const map = new Map(current.map((c) => [c.id, c]))
      if (payload.eventType === 'DELETE') {
        const oldRow = (payload.old ?? {}) as Partial<LegalCase>
        if (oldRow.id && !outbox[oldRow.id]) map.delete(oldRow.id)
      } else {
        const row = (payload.new ?? {}) as LegalCase
        if (row.id) {
          const op = outbox[row.id]
          if (!op) {
            if (row.deleted_at) map.delete(row.id)
            else map.set(row.id, normalize(row))
          } else if (op.type === 'delete') {
            map.delete(row.id)
          } else {
            map.set(row.id, op.row)
          }
        }
      }
      const list = [...map.values()].sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))
      useCases.setState({ cases: list })
      saveLocal(list)
    })
    .subscribe()
  const channel = realtimeChannel
  return () => {
    if (realtimeChannel === channel) realtimeChannel = null
    void client.removeChannel(channel)
  }
}

if (typeof window !== 'undefined' && supabase) {
  window.addEventListener('online', () => {
    if (Object.keys(outbox).length > 0) retryNow()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Object.keys(outbox).length > 0) retryNow()
  })
}
