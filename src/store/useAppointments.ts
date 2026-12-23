import { create } from 'zustand'
import type { Appointment, NewAppointment } from '../types'
import { supabase } from '../lib/supabase'
import { useAuth } from './useAuth'
import { describeError } from '../lib/errors'
import { cleanNames } from '../lib/appointments'
import { idbGet, idbSet } from '../lib/idb'

const LS_KEY = 'lawyer-appts-v1'
const OUTBOX_KEY = 'lawyer-appts-outbox-v1'
const LAST_SYNC_KEY = 'lawyer-appts-lastsync-v1'
const REQ_TIMEOUT_MS = 8000
const RETRY_MIN_MS = 1500
const RETRY_MAX_MS = 30000
const PAGE_SIZE = 500
/** ครั้งแรกจะโหลดย้อนหลังกี่วัน (อนาคตโหลดทั้งหมด) — ที่เก่ากว่านี้ไม่โหลดเพื่อให้เปิดแอปไว */
const INITIAL_WINDOW_DAYS = 180

/** แถวจริงใน Supabase (มีคอลัมน์ sync เพิ่มจาก schema.sql) */
type Row = Appointment & { updated_at?: string; deleted_at?: string | null }

interface CacheBlob {
  savedAt: number
  items: Appointment[]
}

/** snapshot เล็ก ๆ ใน localStorage อ่านแบบ sync เพื่อให้เปิดแอปเห็นนัดทันทีไม่ต้องรอ IDB */
function loadSnapshot(): CacheBlob {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return { savedAt: 0, items: [] }
    const parsed = JSON.parse(raw) as CacheBlob | Appointment[]
    if (Array.isArray(parsed)) return { savedAt: 0, items: parsed } // รูปแบบเก่า
    if (parsed && Array.isArray(parsed.items)) return parsed
  } catch {
    /* ignore */
  }
  return { savedAt: 0, items: [] }
}

const initialSnapshot = loadSnapshot()
let cacheSavedAt = initialSnapshot.savedAt
let pendingSnapshot: Appointment[] | null = null
let snapshotTimer: ReturnType<typeof setTimeout> | null = null

function flushSnapshot(): void {
  if (snapshotTimer !== null) {
    clearTimeout(snapshotTimer)
    snapshotTimer = null
  }
  if (!pendingSnapshot) return
  try {
    localStorage.setItem(LS_KEY, JSON.stringify({ savedAt: cacheSavedAt, items: pendingSnapshot }))
  } catch {
    /* พื้นที่เต็ม/โหมดส่วนตัว — IDB ยังเก็บอยู่ */
  }
  pendingSnapshot = null
}

/**
 * บันทึกแคช: เขียน IndexedDB ทันที (async ไม่บล็อก UI) + snapshot localStorage แบบ debounce
 * แล้ว flush ตอนซ่อน/ปิดแอปเพื่อความปลอดภัยของข้อมูล
 */
function persistItems(list: Appointment[]): void {
  cacheSavedAt = Math.max(Date.now(), cacheSavedAt + 1)
  void idbSet('cache', { savedAt: cacheSavedAt, items: list } satisfies CacheBlob)
  pendingSnapshot = list
  if (snapshotTimer === null) {
    snapshotTimer = setTimeout(flushSnapshot, 300)
  }
}

const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`

const byWhen = (a: Appointment, b: Appointment) =>
  (a.date + a.start_time).localeCompare(b.date + b.start_time)

/** Postgres `time` ส่งกลับมาเป็น "09:00:00" — ตัดให้เหลือ "09:00" เพื่อใช้กับ input[type=time] และแสดงผล */
const toHHmm = (t: unknown): string => {
  const m = String(t ?? '').trim().match(/^(\d{1,2}):(\d{2})/)
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : String(t ?? '').trim()
}

function normalize(r: Row): Appointment {
  const { deleted_at: _d, ...rest } = r
  return {
    ...(rest as Appointment),
    start_time: toHHmm(r.start_time),
    end_time: toHHmm(r.end_time),
    side: r.side ?? '',
    hearing_type: r.hearing_type ?? '',
    plaintiffs: cleanNames(r.plaintiffs),
    defendants: cleanNames(r.defendants),
    petitioners: cleanNames(r.petitioners),
    objectors: cleanNames(r.objectors),
  }
}

function dateDaysAgo(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() - days)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/* ---------------- Outbox: เขียน/ลบในเครื่องทันที แล้วซิงก์เบื้องหลัง ---------------- */

type OutboxOp =
  | { type: 'upsert'; row: Appointment; v: number; at?: number }
  | { type: 'delete'; v: number; at?: number; label?: string }

export interface AppointmentQueueEntry {
  id: string
  kind: 'upsert' | 'delete'
  title: string
  at: number
}

function loadOutbox(): Record<string, OutboxOp> {
  try {
    const raw = JSON.parse(localStorage.getItem(OUTBOX_KEY) ?? '{}')
    return raw && typeof raw === 'object' ? (raw as Record<string, OutboxOp>) : {}
  } catch {
    return {}
  }
}

function loadLastSync(): string | null {
  try {
    return localStorage.getItem(LAST_SYNC_KEY)
  } catch {
    return null
  }
}

function saveLastSync(ts: string): void {
  try {
    localStorage.setItem(LAST_SYNC_KEY, ts)
  } catch {
    /* ignore */
  }
}

let outbox: Record<string, OutboxOp> = loadOutbox()
let opSeq = Date.now()
let flushing = false
let retryTimer: ReturnType<typeof setTimeout> | null = null
let retryDelay = RETRY_MIN_MS
let fetchInFlight: Promise<void> | null = null
/**
 * null = ยังไม่รู้, true = มีคอลัมน์ updated_at/deleted_at แล้ว,
 * false = ยังไม่ได้รัน SQL ใหม่ → ทำงานแบบเดิม (full fetch + hard delete)
 */
let hasSyncColumns: boolean | null = null
/** ตรวจว่ามีคอลัมน์ hearing_type/plaintiffs/... หรือยัง (ถ้ายังไม่รัน schema.sql ซ้ำ จะยังซิงก์ได้) */
let hasExtraColumns = true

function saveOutbox(): void {
  try {
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox))
  } catch {
    /* ignore */
  }
}

function withTimeout<T>(q: PromiseLike<T>, ms = REQ_TIMEOUT_MS): Promise<T> {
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

function isMissingColumn(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const e = error as { code?: string; message?: string }
  if (e.code === '42703' || e.code === 'PGRST204') return true
  const msg = e.message ?? ''
  return /column .*(updated_at|deleted_at).* does not exist/i.test(msg)
}

function isMissingExtraColumn(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const e = error as { code?: string; message?: string }
  if (e.code !== '42703' && e.code !== 'PGRST204') return false
  return /hearing_type|plaintiffs|defendants|petitioners|objectors/i.test(e.message ?? '')
}

function toRow(row: Appointment, includeExtra = true) {
  return {
    id: row.id,
    client_name: row.client_name,
    date: row.date,
    start_time: row.start_time,
    end_time: row.end_time,
    side: row.side,
    owner: row.owner,
    court: row.court,
    room: row.room ?? null,
    case_no: row.case_no ?? null,
    ...(includeExtra
      ? {
          hearing_type: row.hearing_type ?? '',
          plaintiffs: cleanNames(row.plaintiffs),
          defendants: cleanNames(row.defendants),
          petitioners: cleanNames(row.petitioners),
          objectors: cleanNames(row.objectors),
        }
      : {}),
    note: row.note ?? null,
    status: row.status,
    created_at: row.created_at,
  }
}

/** upsert โดยถ้ายังไม่มีคอลัมน์ใหม่ในฐานข้อมูล จะถอยไปส่งเฉพาะคอลัมน์เดิมอัตโนมัติ */
async function upsertRow(
  client: NonNullable<typeof supabase>,
  row: Appointment,
  withDeletedAt: boolean,
) {
  for (;;) {
    const payload = {
      ...toRow(row, hasExtraColumns),
      ...(withDeletedAt ? { deleted_at: null } : {}),
    }
    const res = await withTimeout(client.from('appointments').upsert(payload))
    if (!res.error) return res
    if (hasExtraColumns && isMissingExtraColumn(res.error)) {
      hasExtraColumns = false
      continue
    }
    return res
  }
}

/** รวมข้อมูลจากคลาวด์เข้ากับแคชเดิม: ลบที่ deleted_at, ทับด้วยของใหม่, แล้วให้ outbox ในเครื่องชนะเสมอ */
function mergeCloudRows(current: Appointment[], rows: Row[]): { list: Appointment[]; maxUpdated: string | null } {
  const map = new Map(current.map((x) => [x.id, x]))
  let maxUpdated: string | null = null
  for (const r of rows) {
    if (r.updated_at && (!maxUpdated || r.updated_at > maxUpdated)) maxUpdated = r.updated_at
    if (r.deleted_at) map.delete(r.id)
    else map.set(r.id, normalize(r))
  }
  for (const [id, op] of Object.entries(outbox)) {
    if (op.type === 'delete') map.delete(id)
    else map.set(id, op.row)
  }
  return { list: [...map.values()].sort(byWhen), maxUpdated }
}

/** โหมดเดิม (ยังไม่รัน SQL ใหม่) — ดึงทั้งตารางแทน */
function mergePending(list: Appointment[]): Appointment[] {
  const out = [...list]
  for (const [id, op] of Object.entries(outbox)) {
    if (op.type === 'delete') {
      const i = out.findIndex((x) => x.id === id)
      if (i >= 0) out.splice(i, 1)
    } else {
      const i = out.findIndex((x) => x.id === id)
      if (i >= 0) out[i] = op.row
      else out.push(op.row)
    }
  }
  return out.sort(byWhen)
}

async function legacyFullFetch(client: NonNullable<typeof supabase>): Promise<void> {
  const { data, error } = await withTimeout(
    client
      .from('appointments')
      .select('*')
      .order('date', { ascending: true })
      .order('start_time', { ascending: true })
      .limit(500),
  )
  if (error) throw error
  if (data) {
    const list = mergePending((data as Appointment[]).map((r) => ({ ...r, side: r.side ?? '' })))
    useAppointments.setState({ items: list, loaded: true, syncError: null })
    persistItems(list)
  } else {
    useAppointments.setState({ loaded: true })
  }
}

async function syncFetch(client: NonNullable<typeof supabase>): Promise<void> {
  const lastSync = loadLastSync()
  const state = useAppointments.getState()
  const incoming: Row[] = []
  let maxUpdated: string | null = null
  let cursor = lastSync && state.items.length > 0 ? lastSync : null

  if (cursor) {
    // Delta: ดึงเฉพาะแถวที่เปลี่ยนตั้งแต่ซิงก์ล่าสุด (ใช้ gte กันพลาดแถวเวลาเดียวกัน)
    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await withTimeout(
        client
          .from('appointments')
          .select('*')
          .gte('updated_at', cursor)
          .order('updated_at', { ascending: true })
          .range(from, from + PAGE_SIZE - 1),
      )
      if (error) throw error
      const rows = (data ?? []) as Row[]
      incoming.push(...rows)
      for (const r of rows) {
        if (r.updated_at && (!maxUpdated || r.updated_at > maxUpdated)) maxUpdated = r.updated_at
      }
      if (rows.length < PAGE_SIZE) break
    }
  } else {
    // ครั้งแรก: ย้อนหลัง INITIAL_WINDOW_DAYS วัน + อนาคตทั้งหมด (แบ่งหน้า)
    const cutoff = dateDaysAgo(INITIAL_WINDOW_DAYS)
    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await withTimeout(
        client
          .from('appointments')
          .select('*')
          .gte('date', cutoff)
          .is('deleted_at', null)
          .order('updated_at', { ascending: true })
          .range(from, from + PAGE_SIZE - 1),
      )
      if (error) throw error
      const rows = (data ?? []) as Row[]
      incoming.push(...rows)
      for (const r of rows) {
        if (r.updated_at && (!maxUpdated || r.updated_at > maxUpdated)) maxUpdated = r.updated_at
      }
      if (rows.length < PAGE_SIZE) break
    }
  }

  const { list } = mergeCloudRows(useAppointments.getState().items, incoming)
  useAppointments.setState({ items: list, loaded: true, syncError: null })
  persistItems(list)
  if (maxUpdated) saveLastSync(maxUpdated)
  else if (!cursor) {
    // ยังไม่มีข้อมูลเลย: ใช้เวลาปัจจุบันเป็นจุดเริ่ม delta รอบหน้า
    saveLastSync(new Date().toISOString())
  }
}

function scheduleFlush(delay: number): void {
  if (!supabase || !useAuth.getState().session) return
  if (flushing || retryTimer !== null) return
  retryTimer = setTimeout(() => {
    retryTimer = null
    void flush()
  }, delay)
}

async function sendOp(client: NonNullable<typeof supabase>, id: string, op: OutboxOp): Promise<void> {
  if (op.type === 'delete') {
    if (hasSyncColumns !== false) {
      // soft delete → เครื่องอื่นเรียนรู้ผ่าน delta/realtime (updated_at ตั้งโดย trigger ฝั่งเซิร์ฟเวอร์)
      const res = await withTimeout(
        client.from('appointments').update({ deleted_at: new Date().toISOString() }).eq('id', id),
      )
      if (!res.error) return
      if (!isMissingColumn(res.error)) throw res.error
      hasSyncColumns = false
    }
    const res = await withTimeout(client.from('appointments').delete().eq('id', id))
    if (res.error) throw res.error
    return
  }
  if (hasSyncColumns !== false) {
    const res = await upsertRow(client, op.row, true)
    if (!res.error) return
    if (!isMissingColumn(res.error)) throw res.error
    hasSyncColumns = false
  }
  const res = await upsertRow(client, op.row, false)
  if (res.error) throw res.error
}

async function flush(): Promise<void> {
  // ผู้เยี่ยมชม (ยังไม่ล็อกอิน Supabase Auth) ห้ามส่ง outbox — รอซิงก์หลังล็อกอิน
  if (!supabase || !useAuth.getState().session || flushing) return
  const client = supabase
  flushing = true
  useAppointments.setState({ syncing: true })
  try {
    for (;;) {
      const entry = Object.entries(outbox)[0]
      if (!entry) break
      const [id, op] = entry
      await sendOp(client, id, op)
      // ถ้ามีการแก้/ลบใหม่ระหว่างส่ง (v เปลี่ยน) ให้เก็บ op ใหม่ไว้ส่งรอบถัดไป
      if (outbox[id]?.v === op.v) {
        delete outbox[id]
        saveOutbox()
      }
    }
    retryDelay = RETRY_MIN_MS
    useAppointments.setState({ syncError: null })
  } catch (e) {
    const msg = describeError(e)
    useAppointments.setState({ syncError: msg })
    const delay = retryDelay
    retryDelay = Math.min(retryDelay * 2, RETRY_MAX_MS)
    if (retryTimer !== null) clearTimeout(retryTimer)
    retryTimer = setTimeout(() => {
      retryTimer = null
      void flush()
    }, delay)
  } finally {
    flushing = false
    const left = Object.keys(outbox).length
    useAppointments.setState({ syncing: false, pending: left })
    if (left > 0 && retryTimer === null && !useAppointments.getState().syncError) {
      scheduleFlush(0)
    }
  }
}

function retryNow(): void {
  if (!supabase) return
  if (!useAuth.getState().session) {
    useAppointments.setState({ syncError: null })
    return
  }
  retryDelay = RETRY_MIN_MS
  if (retryTimer !== null) {
    clearTimeout(retryTimer)
    retryTimer = null
  }
  void flush()
}

function enqueue(id: string, op: OutboxOp): void {
  outbox[id] = op
  saveOutbox()
  useAppointments.setState({ pending: Object.keys(outbox).length })
  scheduleFlush(30)
}

/** รายการที่ยังรอซิงก์ในเครื่อง (สำหรับแผงคิวออฟไลน์) — อ่านจาก outbox ล่าสุด */
export function getAppointmentQueue(): AppointmentQueueEntry[] {
  return Object.entries(outbox)
    .map(([id, op]) => ({
      id,
      kind: op.type,
      title:
        op.type === 'upsert'
          ? `${op.row.hearing_type ? `${op.row.hearing_type} · ` : ''}${op.row.client_name} · ${op.row.date} ${op.row.start_time}`
          : (op.label ?? 'นัดหมายที่ถูกลบ'),
      at: op.at ?? op.v,
    }))
    .sort((a, b) => b.at - a.at)
}

interface State {
  items: Appointment[]
  loaded: boolean
  pending: number
  syncing: boolean
  syncError: string | null
  fetchAll: () => Promise<void>
  add: (d: NewAppointment) => Promise<Appointment>
  update: (id: string, d: NewAppointment) => Promise<void>
  remove: (id: string) => Promise<void>
  restoreItem: (row: Appointment) => Promise<void>
  toggleDone: (id: string) => Promise<void>
  retrySync: () => void
  /** เก็บนัดที่ได้จากผลค้นฝั่งเซิร์ฟเวอร์ (เก่ากว่า 180 วัน) เข้าแคชในเครื่อง */
  cacheItems: (rows: Appointment[]) => void
}

export const useAppointments = create<State>((set, get) => ({
  items: initialSnapshot.items.map((r) => normalize(r as Row)),
  loaded: false,
  pending: Object.keys(outbox).length,
  syncing: false,
  syncError: null,
  fetchAll: () => {
    if (fetchInFlight) return fetchInFlight
    const run = async () => {
      if (!supabase) {
        set({ loaded: true })
        return
      }
      const client = supabase
      try {
        if (hasSyncColumns === false) {
          await legacyFullFetch(client)
        } else {
          try {
            await syncFetch(client)
            hasSyncColumns = true
          } catch (e) {
            if (!isMissingColumn(e)) throw e
            // ยังไม่ได้รัน SQL เพิ่มคอลัมน์ → ถอยไปโหมดเดิมอัตโนมัติ
            hasSyncColumns = false
            await legacyFullFetch(client)
          }
        }
        if (Object.keys(outbox).length > 0) retryNow()
      } catch (e) {
        set({ loaded: true, syncError: describeError(e, 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้') })
      }
    }
    const p = run().finally(() => {
      fetchInFlight = null
    })
    fetchInFlight = p
    return p
  },
  add: async (d) => {
    const row: Appointment = {
      ...d,
      id: uid(),
      created_at: new Date().toISOString(),
    }
    const next = [...get().items, row].sort(byWhen)
    set({ items: next })
    persistItems(next)
    if (supabase) enqueue(row.id, { type: 'upsert', row, v: ++opSeq, at: Date.now() })
    return row
  },
  update: async (id, d) => {
    const current = get().items.find((x) => x.id === id)
    const updated = current ? { ...current, ...d } : null
    const next = get()
      .items.map((x) => (x.id === id && updated ? updated : x))
      .sort(byWhen)
    set({ items: next })
    persistItems(next)
    if (supabase && updated) enqueue(id, { type: 'upsert', row: updated, v: ++opSeq, at: Date.now() })
  },
  remove: async (id) => {
    const row = get().items.find((x) => x.id === id)
    const next = get().items.filter((x) => x.id !== id)
    set({ items: next })
    persistItems(next)
    if (supabase) {
      enqueue(id, {
        type: 'delete',
        v: ++opSeq,
        at: Date.now(),
        label: row ? `${row.client_name} · ${row.date} ${row.start_time}` : undefined,
      })
    }
  },
  restoreItem: async (row) => {
    const exists = get().items.some((x) => x.id === row.id)
    const next = (exists ? get().items.map((x) => (x.id === row.id ? row : x)) : [...get().items, row]).sort(
      byWhen,
    )
    set({ items: next })
    persistItems(next)
    if (supabase) enqueue(row.id, { type: 'upsert', row, v: ++opSeq, at: Date.now() })
  },
  toggleDone: async (id) => {
    const next: Appointment[] = get()
      .items.map((x) =>
        x.id === id ? { ...x, status: (x.status === 'done' ? 'confirmed' : 'done') as Appointment['status'] } : x,
      )
      .sort(byWhen)
    set({ items: next })
    persistItems(next)
    const row = next.find((x) => x.id === id)
    if (supabase && row) enqueue(id, { type: 'upsert', row, v: ++opSeq, at: Date.now() })
  },
  retrySync: retryNow,
  cacheItems: (rows) => {
    if (rows.length === 0) return
    const current = get().items
    const map = new Map(current.map((x) => [x.id, x]))
    let changed = false
    for (const r of rows) {
      if (outbox[r.id]) continue // รายการที่ยังรอซิงก์ในเครื่องชนะเสมอ
      if (!map.has(r.id)) {
        map.set(r.id, r)
        changed = true
      }
    }
    if (!changed) return
    const list = [...map.values()].sort(byWhen)
    set({ items: list })
    persistItems(list)
  },
}))

/* ---------------- Realtime: รับการเปลี่ยนแปลงจากเครื่องอื่นทันที ---------------- */

type Channel = ReturnType<NonNullable<typeof supabase>['channel']>
let realtimeChannel: Channel | null = null

export function subscribeRealtime(): () => void {
  const client = supabase
  if (!client || realtimeChannel) return () => {}
  realtimeChannel = client
    .channel('appointments-sync')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments' }, (payload) => {
      const map = new Map(useAppointments.getState().items.map((x) => [x.id, x]))
      if (payload.eventType === 'DELETE') {
        const oldRow = (payload.old ?? {}) as Partial<Row>
        if (oldRow.id && !outbox[oldRow.id]) map.delete(oldRow.id)
      } else {
        const row = (payload.new ?? {}) as Row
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
      const list = [...map.values()].sort(byWhen)
      useAppointments.setState({ items: list })
      persistItems(list)
    })
    .subscribe()
  const channel = realtimeChannel
  return () => {
    if (realtimeChannel === channel) realtimeChannel = null
    void client.removeChannel(channel)
  }
}

// กลับมาออนไลน์ / กลับเข้าแอป → ลองส่งคิวที่ค้างอีกครั้งทันที
if (typeof window !== 'undefined' && supabase) {
  window.addEventListener('online', () => {
    if (Object.keys(outbox).length > 0) retryNow()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Object.keys(outbox).length > 0) retryNow()
  })
}

// flush snapshot localStorage ตอนซ่อน/ปิดแอป กันข้อมูลรอบล่าสุดหาย
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushSnapshot)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushSnapshot()
  })
}

/** โหลดแคชเต็มจาก IndexedDB หลังเปิดแอป (ถ้าใหม่กว่า snapshot ใน localStorage) */
async function hydrateCache(): Promise<void> {
  const blob = await idbGet<CacheBlob>('cache')
  if (!blob || !Array.isArray(blob.items) || blob.items.length === 0) return
  if (blob.savedAt <= cacheSavedAt) return
  const map = new Map<string, Appointment>(blob.items.map((x) => [x.id, x]))
  for (const [id, op] of Object.entries(outbox)) {
    if (op.type === 'delete') map.delete(id)
    else map.set(id, op.row)
  }
  const list = [...map.values()].sort(byWhen)
  cacheSavedAt = blob.savedAt
  useAppointments.setState({ items: list })
}
void hydrateCache()

export function todayStr(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
