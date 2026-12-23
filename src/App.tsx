import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import CalendarStrip from './components/CalendarStrip'
import Timeline from './components/Timeline'
import DeleteConfirm from './components/DeleteConfirm'
import MonthView from './components/MonthView'
import UpcomingBanner from './components/UpcomingBanner'
import LoginScreen from './components/LoginScreen'
import SyncQueueSheet from './components/SyncQueueSheet'
import Icon, { type IconName } from './components/Icon'
import { useUpcoming, useNotifyPermission } from './hooks/useUpcoming'
import { subscribeRealtime, todayStr, useAppointments } from './store/useAppointments'
import { subscribeCasesRealtime, useCases } from './store/useCases'
import { ROLE_LABEL, permissions, useAuth } from './store/useAuth'
import { useStaff } from './store/staff'
import { hasCloud, supabaseHost } from './lib/supabase'
import { searchRemote } from './lib/search'
import { syncHint } from './lib/errors'
import { caseClientName, formatCaseNumber } from './lib/cases'
import { thaiDateLabel, thaiFullDate } from './lib/thai'
import type { Appointment, CaseStatus, LegalCase } from './types'

// แยก chunk ของฟอร์ม/รายละเอียด/เมนู (มีข้อมูลศาล ~115KB) ออกจาก JS ก้อนแรก
const AppointmentSheet = lazy(() => import('./components/AppointmentSheet'))
const DetailModal = lazy(() => import('./components/DetailModal'))
const Drawer = lazy(() => import('./components/Drawer'))
const SharedView = lazy(() => import('./components/SharedView'))
const CasesView = lazy(() => import('./components/CasesView'))
const DashboardView = lazy(() => import('./components/DashboardView'))
const AdminUsersSheet = lazy(() => import('./components/AdminUsersSheet'))

interface ToastState {
  msg: string
  actionLabel?: string
  onAction?: () => void
}

type Tab = 'dashboard' | 'today' | 'cards' | 'cases' | 'search'

interface AppointmentPrefill {
  client_name: string
  court: string
  case_no: string
  plaintiffs?: string[]
  defendants?: string[]
  petitioners?: string[]
  objectors?: string[]
}

/** รองรับทั้งโหมดผู้เยี่ยมชม (ดูนัดอย่างเดียว) และผู้ที่เข้าสู่ระบบแล้ว */
export default function App() {
  const initAuth = useAuth((s) => s.init)
  const sharedCode = location.hash.match(/^#\/v\/(.+)$/)?.[1] ?? null

  useEffect(() => {
    initAuth()
  }, [initAuth])

  // ลิงก์แชร์อ่านอย่างเดียวไม่ต้องล็อกอิน (ข้อมูลอยู่ในตัวลิงก์ ไม่ได้ query ฐานข้อมูล)
  if (sharedCode) {
    return (
      <Suspense fallback={<div className="min-h-dvh bg-iosBg" />}>
        <SharedView code={sharedCode} />
      </Suspense>
    )
  }
  return <AppMain />
}

function AppMain() {
  const session = useAuth((s) => s.session)
  const profile = useAuth((s) => s.profile)
  const authReady = useAuth((s) => s.ready)
  const signOut = useAuth((s) => s.signOut)
  const { signedIn, role, canEdit, isAdmin } = permissions({ session, profile })
  const displayName = profile?.full_name ?? session?.user.email ?? ''
  const [loginOpen, setLoginOpen] = useState(false)
  const [queueOpen, setQueueOpen] = useState(false)
  const [usersOpen, setUsersOpen] = useState(false)
  const {
    items,
    loaded,
    pending,
    syncing,
    syncError,
    fetchAll,
    add,
    update,
    remove,
    restoreItem,
    toggleDone,
    retrySync,
    cacheItems,
  } = useAppointments()
  const {
    cases,
    loaded: casesLoaded,
    error: casesError,
    fetchCases,
    addCase,
    updateCase,
    removeCase,
    restoreCase,
    addNote,
    retrySync: retryCases,
  } = useCases()
  const { staff, addStaff, removeStaff } = useStaff()
  const [selected, setSelected] = useState(todayStr())
  const [month, setMonth] = useState(() => {
    const t = new Date()
    return { y: t.getFullYear(), m: t.getMonth() + 1 }
  })
  const [wholeMonth, setWholeMonth] = useState(false)
  const [sheet, setSheet] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [detail, setDetail] = useState<Appointment | null>(null)
  const [editing, setEditing] = useState<Appointment | null>(null)
  const [deleting, setDeleting] = useState<Appointment | null>(null)
  const [toast, setToast] = useState<ToastState | null>(null)
  const [prefill, setPrefill] = useState<AppointmentPrefill | null>(null)
  const [caseCreateTick, setCaseCreateTick] = useState(0)
  const [openCaseId, setOpenCaseId] = useState<string | null>(null)
  const [casePreset, setCasePreset] = useState<{
    status: 'all' | CaseStatus
    owner: string
    tick: number
  }>({ status: 'all', owner: '', tick: 0 })
  const [shared] = useState<string | null>(() => {
    const m = location.hash.match(/^#\/v\/(.+)$/)
    return m ? m[1] : null
  })
  const [tab, setTab] = useState<Tab>('today')
  const [q, setQ] = useState('')
  const [remoteResults, setRemoteResults] = useState<Appointment[]>([])
  const [remoteLoading, setRemoteLoading] = useState(false)
  const [ownerFilter, setOwnerFilter] = useState('')
  const up = useUpcoming(items)
  const { granted, ask } = useNotifyPermission()
  const toastTimer = useRef<number | null>(null)
  const lastFetchRef = useRef(0)

  const showToast = (msg: string, opts?: { actionLabel?: string; onAction?: () => void }) => {
    setToast({ msg, actionLabel: opts?.actionLabel, onAction: opts?.onAction })
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), opts?.onAction ? 7000 : 3500)
  }

  const openCasesWithFilter = (status: 'all' | CaseStatus = 'all', owner = '') => {
    setCasePreset((p) => ({ status, owner, tick: p.tick + 1 }))
    setTab('cases')
  }

  // เปิดปฏิทินเดือนแล้วกระโดดไปเดือนของนัดล่วงหน้าถัดไป (ถ้ามี)
  const openUpcomingCalendar = () => {
    const t = todayStr()
    const next = [...items]
      .filter((a) => a.status !== 'cancelled' && a.status !== 'done' && a.date >= t)
      .sort((a, b) => (a.date + a.start_time).localeCompare(b.date + b.start_time))[0]
    if (next) {
      setSelected(next.date)
      const [y, m] = next.date.split('-').map(Number)
      setMonth({ y, m })
    }
    setWholeMonth(false)
    setTab('cards')
  }

  const askNotify = async () => {
    const r = await ask()
    if (r === 'granted') showToast('เปิดการแจ้งเตือนแล้ว')
    else if (r === 'denied') showToast('เบราว์เซอร์ไม่อนุญาตการแจ้งเตือน')
    else showToast('อุปกรณ์นี้ยังไม่รองรับ — บน iPhone ให้เพิ่มลงหน้าจอโฮมก่อน')
  }

  const requireEdit = () => {
    if (canEdit) return true
    if (!signedIn) setLoginOpen(true)
    else showToast('บัญชีนี้เป็นโหมดดูอย่างเดียว')
    return false
  }

  const openNewAppointment = () => {
    if (!requireEdit()) return
    setPrefill(null)
    setSheet(true)
  }

  const openAppointmentForCase = (c: LegalCase) => {
    if (!requireEdit()) return
    setPrefill({
      client_name: caseClientName(c),
      court: c.court,
      case_no: formatCaseNumber(c),
      plaintiffs: c.plaintiff_name.trim() ? [c.plaintiff_name.trim()] : [],
      defendants: c.defendant_name.trim() ? [c.defendant_name.trim()] : [],
      petitioners: [],
      objectors: [],
    })
    setSheet(true)
  }

  // เปลี่ยนสถานะล็อกอิน → ปิดหน้าล็อกอิน + ดึงข้อมูลล่าสุดตามสิทธิ์
  useEffect(() => {
    if (!authReady) return
    if (signedIn) setLoginOpen(false)
    void fetchAll()
    void fetchCases()
  }, [authReady, signedIn, session?.user.id, fetchAll, fetchCases])

  // ผู้เยี่ยมชมเห็นเฉพาะตารางนัดหมาย (ไม่เห็นแดชบอร์ด/คดี)
  useEffect(() => {
    if (authReady && !signedIn && (tab === 'dashboard' || tab === 'cases')) setTab('today')
  }, [authReady, signedIn, tab])

  // ดึงครั้งแรก + ดึงใหม่เมื่อกลับเข้าแอป/เน็ตกลับมา (เว้นอย่างน้อย 30 วิ)
  useEffect(() => {
    lastFetchRef.current = Date.now()
    void fetchAll()
    void fetchCases()
    const onWake = () => {
      if (document.visibilityState !== 'visible') return
      if (Date.now() - lastFetchRef.current < 30000) return
      lastFetchRef.current = Date.now()
      void fetchAll()
      void fetchCases()
    }
    document.addEventListener('visibilitychange', onWake)
    window.addEventListener('focus', onWake)
    window.addEventListener('online', onWake)
    return () => {
      document.removeEventListener('visibilitychange', onWake)
      window.removeEventListener('focus', onWake)
      window.removeEventListener('online', onWake)
    }
  }, [fetchAll, fetchCases])

  // รับการเปลี่ยนแปลงจากเครื่องอื่นแบบ Realtime (ทั้งนัดหมายและคดี) เฉพาะตอนเปิดแอปอยู่
  useEffect(() => {
    let stopAppts: (() => void) | null = null
    let stopCases: (() => void) | null = null
    const sync = () => {
      if (document.visibilityState === 'visible') {
        if (!stopAppts) stopAppts = subscribeRealtime()
        if (!stopCases) stopCases = subscribeCasesRealtime()
      } else {
        stopAppts?.()
        stopCases?.()
        stopAppts = null
        stopCases = null
      }
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => {
      document.removeEventListener('visibilitychange', sync)
      stopAppts?.()
      stopCases?.()
    }
  }, [])

  // โหลด chunk ที่อาจใช้บ่อยแบบเงียบ ๆ หลังหน้าแรกพร้อมแล้ว
  useEffect(() => {
    const t = window.setTimeout(() => {
      void import('./components/AppointmentSheet')
      void import('./components/DetailModal')
      void import('./components/Drawer')
      void import('./components/DashboardView')
      void import('./components/CasesView')
    }, 2000)
    return () => window.clearTimeout(t)
  }, [])

  // ปุ่มลัด: N = นัดใหม่, / = ค้นหา
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.key === 'n' || e.key === 'N') openNewAppointment()
      if (e.key === '/') {
        e.preventDefault()
        setTab('search')
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  // เตือนในแอปเมื่อคดีใกล้ถึง (ต้องเปิดหน้าไว้)
  useEffect(() => {
    if (up && granted && up.minsLeft >= 0 && up.minsLeft <= 30 && 'Notification' in window) {
      try {
        new Notification(`อีก ${up.minsLeft} นาที: ${up.item.hearing_type || up.item.client_name}`, {
          body: `${up.item.court} · ${up.item.client_name} · งาน: ${up.item.owner}`,
        })
      } catch {
        /* iOS ไม่อนุญาตจากตรงนี้ ปล่อยผ่าน */
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [up?.item.id])

  const visibleItems = useMemo(
    () => (ownerFilter ? items.filter((a) => a.owner === ownerFilter) : items),
    [items, ownerFilter],
  )

  const counts = useMemo(() => {
    const c: Record<string, number> = {}
    for (const a of visibleItems) c[a.date] = (c[a.date] ?? 0) + 1
    return c
  }, [visibleItems])

  const sorted = (list: Appointment[]) =>
    [...list].sort((a, b) => (a.date + a.start_time).localeCompare(b.date + b.start_time))

  const dayItems = useMemo(
    () => sorted(visibleItems.filter((a) => a.date === selected)),
    [visibleItems, selected],
  )

  const monthItems = useMemo(() => {
    const prefix = `${month.y}-${String(month.m).padStart(2, '0')}`
    return sorted(visibleItems.filter((a) => a.date.startsWith(prefix)))
  }, [visibleItems, month])

  const monthDayItems = useMemo(
    () => monthItems.filter((a) => a.date === selected),
    [monthItems, selected],
  )

  // ค้นหาในเครื่องทันที + ยิงค้นฝั่งเซิร์ฟเวอร์ (RPC) แบบ debounce สำหรับนัดเก่านอกแคช
  useEffect(() => {
    const s = q.trim()
    if (s.length < 2) {
      setRemoteResults([])
      setRemoteLoading(false)
      return
    }
    let cancelled = false
    setRemoteLoading(true)
    const t = window.setTimeout(async () => {
      const rows = await searchRemote(s)
      if (cancelled) return
      if (rows) {
        cacheItems(rows)
        setRemoteResults(rows)
      } else {
        setRemoteResults([])
      }
      setRemoteLoading(false)
    }, 250)
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [q, cacheItems])

  const results = useMemo(() => {
    const s = q.trim()
    if (!s) return []
    const needle = s.toLowerCase()
    const seen = new Set<string>()
    const out: Appointment[] = []
    for (const a of items) {
      if (
        [
          a.client_name,
          a.court,
          a.owner,
          a.case_no ?? '',
          a.note ?? '',
          a.hearing_type ?? '',
          ...(a.plaintiffs ?? []),
          ...(a.defendants ?? []),
          ...(a.petitioners ?? []),
          ...(a.objectors ?? []),
        ]
          .join(' ')
          .toLowerCase()
          .includes(needle)
      ) {
        seen.add(a.id)
        out.push(a)
      }
    }
    for (const a of remoteResults) {
      if (!seen.has(a.id)) {
        seen.add(a.id)
        out.push(a)
      }
    }
    return sorted(out).slice(0, 50)
  }, [items, q, remoteResults])

  // ค้นคดีในเครื่อง (เฉพาะผู้ที่ล็อกอินแล้ว — guest ดูได้แค่นัดหมาย)
  const caseResults = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!s || !signedIn) return []
    return cases
      .filter((c) =>
        [
          formatCaseNumber(c),
          c.case_number,
          c.case_year,
          c.category,
          c.plaintiff_name,
          c.defendant_name,
          c.court,
          c.responsible,
          c.client_contact_name ?? '',
          c.client_phone ?? '',
        ]
          .join(' ')
          .toLowerCase()
          .includes(s),
      )
      .slice(0, 20)
  }, [cases, q, signedIn])

  const courtsInUse = useMemo(() => [...new Set(items.map((x) => x.court).filter(Boolean))], [items])
  const ownersInUse = useMemo(() => [...new Set(items.map((x) => x.owner).filter(Boolean))], [items])
  const allStaff = useMemo(() => [...new Set([...staff, ...ownersInUse])], [staff, ownersInUse])

  // เปิดจากลิงก์แชร์ #/v/xxxx → หน้าเดียวอ่านอย่างเดียว
  if (shared) {
    return (
      <Suspense fallback={<div className="min-h-dvh bg-iosBg" />}>
        <SharedView code={shared} />
      </Suspense>
    )
  }

  const pickMonthDay = (d: string) => {
    setSelected(d)
    const [y, m] = d.split('-').map(Number)
    setMonth({ y, m })
  }

  const changeMonth = (y: number, m: number) => {
    setMonth({ y, m })
    const prefix = `${y}-${String(m).padStart(2, '0')}`
    if (!selected.startsWith(prefix)) {
      const firstWith = visibleItems
        .filter((a) => a.date.startsWith(prefix))
        .map((a) => a.date)
        .sort()[0]
      setSelected(firstWith ?? `${prefix}-01`)
    }
  }

  return (
    <div className="mx-auto min-h-dvh w-full max-w-md bg-iosBg pb-28">
      <header className="sticky top-0 z-10 bg-iosBg/95 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <button onClick={() => setDrawer(true)} className="icon-btn" aria-label="เมนู">
            <Icon name="menu" size={20} />
          </button>
          <h1 className="min-w-0 flex-1 truncate text-[22px] font-extrabold leading-tight tracking-[-0.01em]">
            นัดหมายทนาย
          </h1>
          {authReady && !signedIn ? (
            <button
              onClick={() => setLoginOpen(true)}
              className="min-h-[40px] shrink-0 rounded-full bg-ink px-3.5 text-[13px] font-bold text-white"
            >
              เข้าสู่ระบบ
            </button>
          ) : authReady && signedIn ? (
            !granted ? (
              <button
                onClick={() => void askNotify()}
                className="icon-btn relative border-iosBlue/30 text-iosBlue"
                aria-label="เปิดการแจ้งเตือน"
                title="เปิดการแจ้งเตือน"
              >
                <Icon name="bell" size={19} />
                <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-iosOrange" />
              </button>
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center text-muted" aria-hidden="true">
                <Icon name="bell" size={19} />
              </div>
            )
          ) : null}
        </div>
        <div className="mt-1.5 flex min-h-[22px] flex-wrap items-center gap-x-2 gap-y-1 px-0.5 text-[12px] text-muted">
          {!signedIn ? (
            <span className="inline-flex items-center gap-1.5">
              <Icon name="lock" size={12} />
              โหมดดูอย่างเดียว · {items.length} นัด
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <span className={`h-1.5 w-1.5 rounded-full ${hasCloud() ? 'bg-emerald-600' : 'bg-gray-400'}`} />
              {hasCloud() ? 'ซิงก์สำนักงาน' : 'ออฟไลน์ในเครื่อง'} · {items.length} นัด
              {displayName ? ` · ${displayName}` : ''}
              {role === 'admin' ? ' · ผู้ดูแลระบบ' : role === 'viewer' ? ' · ดูอย่างเดียว' : ''}
            </span>
          )}
          {!loaded && items.length > 0 && <span>· กำลังอัปเดต…</span>}
          {loaded && syncing && (
            <span className="inline-flex items-center gap-1">
              <Icon name="refresh" size={12} className="animate-spin" />
              กำลังซิงก์…
            </span>
          )}
          {loaded && !syncing && pending > 0 && !syncError && (
            <span className="inline-flex items-center">
              ·
              <button
                type="button"
                onClick={() => setQueueOpen(true)}
                className="inline-flex min-h-[32px] items-center gap-0.5 px-1 font-semibold text-iosBlue"
                aria-label={`ดูคิวรอซิงก์ ${pending} รายการ`}
              >
                รอซิงก์ {pending} · ดูคิว
              </button>
            </span>
          )}
          {syncError && (
            <button onClick={retrySync} className="inline-flex min-h-[28px] items-center gap-1 font-semibold text-iosOrange">
              <Icon name="alertCircle" size={13} />
              ซิงก์ไม่สำเร็จ · ลองใหม่
            </button>
          )}
        </div>
      </header>

      <main className="flex flex-col gap-3 px-3.5">
        {syncError && (
          <div role="alert" className="rounded-[14px] border border-[#F1C8C2] bg-[#FDF1EF] p-3 text-[12px]">
            <div className="flex items-start gap-2 font-bold text-iosRed">
              <Icon name="alertTriangle" size={15} className="mt-0.5 shrink-0" />
              ซิงก์กับฐานข้อมูลไม่สำเร็จ
            </div>
            <div className="mt-1 break-words font-mono text-[11px] leading-relaxed text-[#6b1f17]">
              {syncError}
            </div>
            <div className="mt-1 text-[11px] text-[#6b1f17]/80">Supabase: {supabaseHost}</div>
            <div className="mt-1.5 leading-relaxed text-[#6b1f17]">{syncHint(syncError)}</div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                onClick={retrySync}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#F1C8C2] bg-white px-3.5 text-[12px] font-bold text-iosRed"
              >
                <Icon name="refresh" size={13} />
                ลองซิงก์ใหม่
              </button>
              {pending > 0 && signedIn && (
                <button
                  onClick={() => setQueueOpen(true)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#F1C8C2] bg-white px-3.5 text-[12px] font-bold text-[#6b1f17]"
                >
                  <Icon name="info" size={13} />
                  ดูคิวที่ค้าง ({pending})
                </button>
              )}
            </div>
          </div>
        )}
        {(tab === 'today' || tab === 'cards') && (
          <div
            className="grid grid-cols-2 gap-1 rounded-[14px] border border-line bg-white p-1"
            role="tablist"
            aria-label="มุมมองนัดหมาย"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'today'}
              onClick={() => setTab('today')}
              className={`min-h-[40px] rounded-[11px] text-[13px] font-semibold transition-colors ${
                tab === 'today' ? 'bg-ink text-white' : 'text-muted'
              }`}
            >
              วันนี้
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'cards'}
              onClick={() => setTab('cards')}
              className={`min-h-[40px] rounded-[11px] text-[13px] font-semibold transition-colors ${
                tab === 'cards' ? 'bg-ink text-white' : 'text-muted'
              }`}
            >
              ปฏิทินเดือน
            </button>
          </div>
        )}
        {tab === 'today' && <UpcomingBanner up={up} onOpen={setDetail} />}

        {tab === 'dashboard' ? (
          <Suspense fallback={<div className="ios-card h-40 animate-pulse" />}>
            <DashboardView
              items={items}
              cases={cases}
              casesLoaded={casesLoaded}
              onGoToday={() => setTab('today')}
              onGoCalendar={openUpcomingCalendar}
              onGoCases={() => openCasesWithFilter('all')}
              onGoCasesStatus={(status) => openCasesWithFilter(status)}
              onGoAppointmentsOwner={(owner) => {
                setOwnerFilter(owner)
                setTab('today')
              }}
              onAddAppointment={openNewAppointment}
              onAddCase={() => {
                if (!requireEdit()) return
                setTab('cases')
                setCaseCreateTick((t) => t + 1)
              }}
              onOpenAppointment={setDetail}
            />
          </Suspense>
        ) : tab === 'cases' ? (
          <Suspense fallback={<div className="ios-card h-40 animate-pulse" />}>
            <CasesView
              cases={cases}
              loaded={casesLoaded}
              error={casesError}
              appointments={items}
              staff={allStaff}
              authorName={allStaff[0] ?? 'สำนักงาน'}
              onAddCase={addCase}
              onUpdateCase={updateCase}
              onRemoveCase={removeCase}
              onAddNote={addNote}
              onAddAppointmentForCase={openAppointmentForCase}
              onOpenAppointment={setDetail}
              openNewSignal={caseCreateTick}
              openCaseId={openCaseId}
              onOpenCaseHandled={() => setOpenCaseId(null)}
              onCaseRemoved={(row) => {
                showToast(`ลบคดี ${formatCaseNumber(row)} แล้ว`, {
                  actionLabel: 'เลิกทำ',
                  onAction: () => {
                    void restoreCase(row)
                    setToast(null)
                    showToast(`กู้คืนคดี ${formatCaseNumber(row)} แล้ว`)
                  },
                })
              }}
              filterPreset={casePreset}
              onFilterPresetApplied={() => setCasePreset({ status: 'all', owner: '', tick: 0 })}
              canEdit={canEdit}
              onRequireLogin={requireEdit}
            />
          </Suspense>
        ) : !loaded && items.length === 0 ? (
          <div className="flex flex-col gap-3" aria-busy="true" aria-label="กำลังโหลดนัดหมาย">
            <div className="ios-card h-16 animate-pulse" />
            <div className="ios-card h-24 animate-pulse" />
            <div className="ios-card h-24 animate-pulse" />
            <div className="ios-card h-24 animate-pulse" />
          </div>
        ) : (
          <>
        {tab === 'today' && (
          <>
            <CalendarStrip selected={selected} counts={counts} onSelect={setSelected} />
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="min-w-0 truncate text-[14px] font-semibold text-muted">
                {thaiDateLabel(selected)} · {dayItems.length} นัด
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <OwnerFilter value={ownerFilter} onChange={setOwnerFilter} staff={allStaff} />
                <button onClick={() => setSelected(todayStr())} className="chip-btn">
                  วันนี้
                </button>
              </div>
            </div>
            <Timeline items={dayItems} onOpen={setDetail} />
          </>
        )}

        {tab === 'cards' && (
          <>
            <MonthView
              year={month.y}
              month={month.m}
              counts={counts}
              selected={selected}
              onMonth={changeMonth}
              onSelect={pickMonthDay}
            />
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="min-w-0 truncate text-[14px] font-semibold text-muted">
                {wholeMonth ? `ทั้งเดือน · ${monthItems.length} นัด` : `${thaiDateLabel(selected)} · ${monthDayItems.length} นัด`}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <OwnerFilter value={ownerFilter} onChange={setOwnerFilter} staff={allStaff} />
                <button onClick={() => setWholeMonth(!wholeMonth)} className="chip-btn">
                  {wholeMonth ? 'ดูเป็นวัน' : 'ดูทั้งเดือน'}
                </button>
              </div>
            </div>
            {wholeMonth ? (
              <div className="flex flex-col gap-4">
                {monthItems.length === 0 && (
                  <div className="ios-card px-6 py-10 text-center text-[14px] text-muted">เดือนนี้ยังไม่มีนัด</div>
                )}
                {groupByDate(monthItems).map(([d, list]) => (
                  <div key={d}>
                    <div className="mb-1.5 px-1 text-[13px] font-bold text-muted">{thaiFullDate(d)}</div>
                    <Timeline items={list} onOpen={setDetail} />
                  </div>
                ))}
              </div>
            ) : (
              <Timeline items={monthDayItems} onOpen={setDetail} />
            )}
          </>
        )}

        {tab === 'search' && (
          <div className="flex flex-col gap-3">
            <div className="relative">
              <Icon
                name="search"
                size={18}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                className="ios-input pl-10"
                placeholder="ชื่อลูกความ ศาล ทนาย เลขคดี"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                autoFocus
              />
            </div>
            {q.trim().length >= 2 && remoteLoading && (
              <div className="px-1 text-[12px] text-muted">กำลังค้นหาเพิ่มเติม…</div>
            )}
            {q.trim() ? (
              results.length > 0 || caseResults.length > 0 ? (
                <>
                  <div className="px-1 text-[13px] font-semibold text-muted">
                    พบ {results.length + caseResults.length} รายการ
                    {caseResults.length > 0 ? ` · คดี ${caseResults.length}` : ''}
                    {results.length > 0 ? ` · นัดหมาย ${results.length}` : ''}
                  </div>
                  {caseResults.length > 0 && (
                    <div className="flex flex-col gap-2">
                      <div className="px-1 text-[12px] font-bold text-iosBlue">คดีที่เกี่ยวข้อง</div>
                      {caseResults.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setTab('cases')
                            setOpenCaseId(c.id)
                          }}
                          className="ios-card flex w-full flex-col gap-1.5 p-3.5 text-left transition-transform active:scale-[0.99]"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[12px] font-bold text-iosBlue tabular-nums">
                                {formatCaseNumber(c)}
                              </div>
                              <div className="mt-0.5 truncate text-[15px] font-bold">{caseClientName(c)}</div>
                            </div>
                            <span className="shrink-0 rounded-full bg-[#EAF1F8] px-2.5 py-1 text-[11px] font-bold text-iosBlue">
                              เปิดคดี
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[12px] text-muted">
                            <Icon name="mapPin" size={13} className="shrink-0" />
                            <span className="truncate">{c.court || 'ไม่ระบุศาล'}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                  {results.length > 0 && (
                    <div className="flex flex-col gap-2">
                      {caseResults.length > 0 && (
                        <div className="px-1 text-[12px] font-bold text-iosBlue">นัดหมายที่เกี่ยวข้อง</div>
                      )}
                      <Timeline items={results} showDate onOpen={setDetail} />
                    </div>
                  )}
                </>
              ) : (
                <div className="ios-card flex flex-col items-center gap-2 px-6 py-10 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-iosBg text-muted">
                    <Icon name="search" size={22} />
                  </div>
                  <div className="text-[15px] font-bold">ไม่พบผลการค้นหา</div>
                  <div className="text-[13px] text-muted">ลองพิมพ์ชื่ออื่น หรือล้างคำค้น</div>
                  <button onClick={() => setQ('')} className="chip-btn mt-1">
                    ล้างคำค้น
                  </button>
                </div>
              )
            ) : (
              <div className="ios-card flex flex-col items-center gap-2 px-6 py-10 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-iosBg text-muted">
                  <Icon name="search" size={22} />
                </div>
                <div className="text-[15px] font-bold">ค้นหานัดหมาย</div>
                <div className="text-[13px] text-muted">พิมพ์ชื่อลูกความ ศาล ทนาย หรือเลขคดี</div>
              </div>
            )}
          </div>
        )}
          </>
        )}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-10 mx-auto max-w-md border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="grid grid-cols-5">
          <NavButton
            label="ภาพรวม"
            icon="layoutDashboard"
            active={tab === 'dashboard'}
            onClick={() => {
              if (!signedIn) setLoginOpen(true)
              else setTab('dashboard')
            }}
          />
          <NavButton
            label="นัดหมาย"
            icon="calendarDays"
            active={tab === 'today' || tab === 'cards'}
            onClick={() => setTab(tab === 'cards' ? 'cards' : 'today')}
          />
          <button
            onClick={openNewAppointment}
            aria-label="เพิ่มนัดใหม่"
            className="flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-iosBlue"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-iosBlue text-white shadow-float">
              <Icon name="plus" size={18} strokeWidth={2.2} />
            </span>
            เพิ่มนัด
          </button>
          <NavButton
            label="คดี"
            icon="folder"
            active={tab === 'cases'}
            onClick={() => {
              if (!signedIn) setLoginOpen(true)
              else setTab('cases')
            }}
          />
          <NavButton
            label="ค้นหา"
            icon="search"
            active={tab === 'search'}
            onClick={() => setTab('search')}
          />
        </div>
      </nav>

      {drawer && (
        <Suspense fallback={<div className="fixed inset-0 z-40 bg-black/20" />}>
          <Drawer
            open={drawer}
            onClose={() => setDrawer(false)}
            staff={allStaff}
            onAddStaff={addStaff}
            onRemoveStaff={removeStaff}
            items={items}
            pinnedStaff={ownersInUse}
            canEdit={canEdit}
            isAdmin={isAdmin}
            profileName={displayName || undefined}
            roleLabel={signedIn ? ROLE_LABEL[role] : undefined}
            onOpenUsers={
              isAdmin
                ? () => {
                    setDrawer(false)
                    setUsersOpen(true)
                  }
                : undefined
            }
            onLogin={!signedIn ? () => { setDrawer(false); setLoginOpen(true) } : undefined}
            onSignOut={
              signedIn
                ? () => {
                    void signOut()
                    setTab('today')
                  }
                : undefined
            }
          />
        </Suspense>
      )}

      {detail && (
        <Suspense fallback={<div className="fixed inset-0 z-50 bg-black/20" />}>
          <DetailModal
            item={items.find((x) => x.id === detail.id) ?? detail}
            onClose={() => setDetail(null)}
            onToggle={(id) => void toggleDone(id)}
            onEdit={(a) => {
              setDetail(null)
              setEditing(a)
            }}
            onAskDelete={(a) => {
              setDetail(null)
              setDeleting(a)
            }}
            canEdit={canEdit}
            onRequireLogin={requireEdit}
          />
        </Suspense>
      )}

      {deleting && (
        <DeleteConfirm
          key={deleting.id}
          item={deleting}
          onClose={() => setDeleting(null)}
          onConfirm={(id) => {
            const row = items.find((x) => x.id === id)
            if (!row) return
            void remove(id)
            setDeleting(null)
            setDetail(null)
            showToast(`ลบนัด: ${row.client_name}`, {
              actionLabel: 'เลิกทำ',
              onAction: () => {
                void restoreItem(row)
                setToast(null)
                showToast(`กู้คืนนัด ${row.client_name} แล้ว`)
              },
            })
          }}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 top-[max(1rem,env(safe-area-inset-top))] z-[70] flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-[18px] bg-ink py-1.5 pl-4 pr-2 text-[13px] font-semibold text-white shadow-lg"
        >
          <Icon name="checkCircle" size={16} className="shrink-0" />
          <span className="min-w-0 py-1.5 leading-snug">{toast.msg}</span>
          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              onClick={toast.onAction}
              className="min-h-[44px] shrink-0 rounded-full bg-white/15 px-3.5 text-[13px] font-extrabold text-white transition-colors active:bg-white/25"
            >
              {toast.actionLabel}
            </button>
          )}
        </div>
      )}

      {queueOpen && (
        <SyncQueueSheet
          open={queueOpen}
          onClose={() => setQueueOpen(false)}
          onRetry={() => {
            retrySync()
            retryCases()
          }}
        />
      )}

      {usersOpen && isAdmin && (
        <Suspense fallback={<div className="fixed inset-0 z-[63] bg-black/30" />}>
          <AdminUsersSheet onClose={() => setUsersOpen(false)} currentUserId={session?.user.id} />
        </Suspense>
      )}

      {loginOpen && <LoginScreen onClose={() => setLoginOpen(false)} />}

      {(sheet || editing !== null) && canEdit && (
        <Suspense fallback={<div className="fixed inset-0 z-50 bg-black/20" />}>
          <AppointmentSheet
            open={sheet || editing !== null}
            initial={editing}
            date={selected}
            staff={allStaff}
            onAddStaff={addStaff}
            courtsInUse={courtsInUse}
            allItems={items}
            cases={cases}
            casesLoaded={casesLoaded}
            prefill={prefill}
            onClose={() => {
              setSheet(false)
              setEditing(null)
              setPrefill(null)
            }}
            onSave={async (d) => {
              if (editing) {
                await update(editing.id, d)
                setEditing(null)
              } else {
                await add(d)
              }
              setSelected(d.date)
            }}
          />
        </Suspense>
      )}
    </div>
  )
}

function NavButton({
  label,
  icon,
  active,
  onClick,
}: {
  label: string
  icon: IconName
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
        active ? 'text-iosBlue' : 'text-muted'
      }`}
    >
      <Icon name={icon} size={22} strokeWidth={active ? 2.1 : 1.8} />
      {label}
    </button>
  )
}

function OwnerFilter({
  value,
  onChange,
  staff,
}: {
  value: string
  onChange: (v: string) => void
  staff: string[]
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label="กรองตามทนาย"
      className={`min-h-[44px] max-w-[118px] rounded-full border px-3 text-[13px] font-semibold outline-none transition-colors ${
        value ? 'border-iosBlue bg-[#EAF1F8] text-iosBlue' : 'border-line bg-white text-ink'
      }`}
    >
      <option value="">ทุกทนาย</option>
      {staff.map((s) => (
        <option key={s} value={s}>
          {s}
        </option>
      ))}
    </select>
  )
}

function groupByDate(list: Appointment[]): [string, Appointment[]][] {
  const m = new Map<string, Appointment[]>()
  for (const a of list) {
    const g = m.get(a.date) ?? []
    g.push(a)
    m.set(a.date, g)
  }
  return [...m.entries()]
}
