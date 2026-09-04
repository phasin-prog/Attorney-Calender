import { useEffect, useMemo, useState } from 'react'
import CalendarStrip from './components/CalendarStrip'
import Timeline from './components/Timeline'
import DetailModal from './components/DetailModal'
import MonthView from './components/MonthView'
import Drawer from './components/Drawer'
import UpcomingBanner from './components/UpcomingBanner'
import AppointmentSheet from './components/AppointmentSheet'
import { useUpcoming, useNotifyPermission } from './hooks/useUpcoming'
import { todayStr, useAppointments } from './store/useAppointments'
import { useStaff } from './store/staff'
import { hasCloud } from './lib/supabase'
import { thaiDateLabel, thaiFullDate } from './lib/thai'
import type { Appointment } from './types'

type Tab = 'today' | 'cards' | 'search'

export default function App() {
  const { items, fetchAll, add, remove, toggleDone } = useAppointments()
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
  const [tab, setTab] = useState<Tab>('today')
  const [q, setQ] = useState('')
  const up = useUpcoming(items)
  const { granted, ask } = useNotifyPermission()

  useEffect(() => {
    void fetchAll()
  }, [fetchAll])

  // ปุ่มลัด: N = นัดใหม่, / = ค้นหา
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.key === 'n' || e.key === 'N') setSheet(true)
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
        new Notification(`อีก ${up.minsLeft} นาที: ${up.item.client_name}`, {
          body: `${up.item.court} · งาน: ${up.item.owner}`,
        })
      } catch {
        /* iOS ไม่อนุญาตจากตรงนี้ ปล่อยผ่าน */
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [up?.item.id])

  const counts = useMemo(() => {
    const c: Record<string, number> = {}
    for (const a of items) c[a.date] = (c[a.date] ?? 0) + 1
    return c
  }, [items])

  const sorted = (list: Appointment[]) =>
    [...list].sort((a, b) => (a.date + a.start_time).localeCompare(b.date + b.start_time))

  const dayItems = useMemo(
    () => sorted(items.filter((a) => a.date === selected)),
    [items, selected],
  )

  const monthItems = useMemo(() => {
    const prefix = `${month.y}-${String(month.m).padStart(2, '0')}`
    return sorted(items.filter((a) => a.date.startsWith(prefix)))
  }, [items, month])

  const monthDayItems = useMemo(
    () => monthItems.filter((a) => a.date === selected),
    [monthItems, selected],
  )

  const results = useMemo(() => {
    const s = q.trim()
    if (!s) return []
    return sorted(
      items.filter((a) =>
        `${a.client_name} ${a.court} ${a.owner} ${a.case_no ?? ''} ${a.note ?? ''}`.includes(s),
      ),
    ).slice(0, 50)
  }, [items, q])

  const courtsInUse = useMemo(() => [...new Set(items.map((x) => x.court).filter(Boolean))], [items])
  const ownersInUse = useMemo(() => [...new Set(items.map((x) => x.owner).filter(Boolean))], [items])
  const allStaff = useMemo(() => [...new Set([...staff, ...ownersInUse])], [staff, ownersInUse])

  const pickMonthDay = (d: string) => {
    setSelected(d)
    const [y, m] = d.split('-').map(Number)
    setMonth({ y, m })
  }

  return (
    <div className="mx-auto min-h-dvh w-full max-w-md bg-iosBg pb-28">
      <header className="sticky top-0 z-10 bg-iosBg/80 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setDrawer(true)}
            className="rounded-xl bg-white px-3 py-2 text-[20px] shadow-sm"
            aria-label="เมนู"
          >
            ☰
          </button>
          <h1 className="text-[24px] font-extrabold leading-tight">นัดหมายทนาย</h1>
        </div>
        <div className="mt-0.5 text-[13px] text-gray-500">
          {hasCloud() ? '● ซิงก์สำนักงาน' : '○ ออฟไลน์ในเครื่อง'} · {items.length} นัด
          {!granted && (
            <button onClick={() => void ask()} className="ml-2 font-semibold text-iosBlue">
              เปิดแจ้งเตือน
            </button>
          )}
        </div>
      </header>

      <main className="flex flex-col gap-3 px-3">
        <UpcomingBanner up={up} />

        {tab === 'today' && (
          <>
            <CalendarStrip selected={selected} counts={counts} onSelect={setSelected} />
            <div className="flex items-center justify-between px-1">
              <div className="text-[15px] font-bold text-gray-600">
                {thaiDateLabel(selected)} · {dayItems.length} นัด
              </div>
              <button onClick={() => setSelected(todayStr())} className="text-[14px] font-semibold text-iosBlue">
                วันนี้
              </button>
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
              onMonth={(y, m) => setMonth({ y, m })}
              onSelect={pickMonthDay}
            />
            <div className="flex items-center justify-between px-1">
              <div className="text-[15px] font-bold text-gray-600">
                {wholeMonth ? `ทั้งเดือน · ${monthItems.length} นัด` : `${thaiDateLabel(selected)} · ${monthDayItems.length} นัด`}
              </div>
              <button onClick={() => setWholeMonth(!wholeMonth)} className="text-[14px] font-semibold text-iosBlue">
                {wholeMonth ? 'ดูเป็นวัน' : 'ดูทั้งเดือน'}
              </button>
            </div>
            {wholeMonth ? (
              <div className="flex flex-col gap-4">
                {monthItems.length === 0 && (
                  <div className="ios-card p-6 text-center text-gray-500">เดือนนี้ยังไม่มีนัด</div>
                )}
                {groupByDate(monthItems).map(([d, list]) => (
                  <div key={d}>
                    <div className="mb-1.5 px-1 text-[14px] font-bold text-gray-600">{thaiFullDate(d)}</div>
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
          <div className="flex flex-col gap-2">
            <input
              className="ios-input bg-white"
              placeholder="ค้นหา ชื่อ / ศาล / ทนาย / เลขคดี  (กด / )"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              autoFocus
            />
            <Timeline items={results} showDate onOpen={setDetail} />
          </div>
        )}
      </main>

      <button
        onClick={() => setSheet(true)}
        className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-20 h-14 w-14 rounded-full bg-iosBlue text-[28px] font-bold text-white shadow-lg active:scale-95"
        aria-label="นัดใหม่"
      >
        +
      </button>

      <nav className="fixed inset-x-0 bottom-0 z-10 mx-auto max-w-md border-t bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="grid grid-cols-3 text-center text-[14px] font-semibold">
          {(
            [
              ['today', 'วันนี้'],
              ['cards', 'การ์ด'],
              ['search', 'ค้นหา'],
            ] as [Tab, string][]
          ).map(([t, label]) => (
            <button key={t} onClick={() => setTab(t)} className={`py-3 ${tab === t ? 'text-iosBlue' : 'text-gray-400'}`}>
              {label}
            </button>
          ))}
        </div>
      </nav>

      <Drawer
        open={drawer}
        onClose={() => setDrawer(false)}
        staff={allStaff}
        onAddStaff={addStaff}
        onRemoveStaff={removeStaff}
        items={items}
      />

      <DetailModal
        item={detail ? (items.find((x) => x.id === detail.id) ?? detail) : null}
        onClose={() => setDetail(null)}
        onToggle={(id) => void toggleDone(id)}
        onDelete={(id) => void remove(id)}
      />

      <AppointmentSheet
        open={sheet}
        date={selected}
        staff={allStaff}
        onAddStaff={addStaff}
        courtsInUse={courtsInUse}
        dayItems={dayItems}
        onClose={() => setSheet(false)}
        onSave={async (d) => {
          await add(d)
          setSelected(d.date)
        }}
      />
    </div>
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
