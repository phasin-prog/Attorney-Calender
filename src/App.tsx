import { useEffect, useMemo, useState } from 'react'
import CalendarStrip from './components/CalendarStrip'
import Timeline from './components/Timeline'
import UpcomingBanner from './components/UpcomingBanner'
import AppointmentSheet from './components/AppointmentSheet'
import { useUpcoming, useNotifyPermission } from './hooks/useUpcoming'
import { todayStr, useAppointments } from './store/useAppointments'
import { hasCloud } from './lib/supabase'

type Tab = 'today' | 'search'

export default function App() {
  const { items, fetchAll, add, remove, toggleDone } = useAppointments()
  const [selected, setSelected] = useState(todayStr())
  const [sheet, setSheet] = useState(false)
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

  const dayItems = useMemo(
    () =>
      items
        .filter((a) => a.date === selected)
        .sort((a, b) => a.start_time.localeCompare(b.start_time)),
    [items, selected],
  )

  const results = useMemo(() => {
    const s = q.trim()
    if (!s) return []
    return items
      .filter((a) =>
        `${a.client_name} ${a.court} ${a.owner} ${a.case_no ?? ''} ${a.note ?? ''}`.includes(s),
      )
      .slice(0, 50)
  }, [items, q])

  const courtsInUse = useMemo(() => [...new Set(items.map((x) => x.court).filter(Boolean))], [items])
  const ownersInUse = useMemo(() => [...new Set(items.map((x) => x.owner).filter(Boolean))], [items])

  return (
    <div className="mx-auto min-h-dvh w-full max-w-md bg-iosBg pb-28">
      <header className="sticky top-0 z-10 bg-iosBg/80 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur">
        <h1 className="text-[28px] font-extrabold leading-tight">นัดหมายทนาย</h1>
        <div className="text-[13px] text-gray-500">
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
        <CalendarStrip selected={selected} counts={counts} onSelect={setSelected} />

        {tab === 'today' ? (
          <>
            <div className="flex items-center justify-between px-1">
              <div className="text-[15px] font-bold text-gray-600">
                {selected} · {dayItems.length} นัด
              </div>
              <button onClick={() => setSelected(todayStr())} className="text-[14px] font-semibold text-iosBlue">
                วันนี้
              </button>
            </div>
            <Timeline items={dayItems} onToggle={(id) => void toggleDone(id)} onDelete={(id) => void remove(id)} />
          </>
        ) : (
          <div className="flex flex-col gap-2">
            <input
              className="ios-input bg-white"
              placeholder="ค้นหา ชื่อ / ศาล / งานของใคร / เลขคดี  (กด / )"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              autoFocus
            />
            <Timeline items={results} onToggle={(id) => void toggleDone(id)} onDelete={(id) => void remove(id)} />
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
        <div className="grid grid-cols-2 text-center text-[14px] font-semibold">
          <button onClick={() => setTab('today')} className={`py-3 ${tab === 'today' ? 'text-iosBlue' : 'text-gray-400'}`}>
            วันนี้
          </button>
          <button onClick={() => setTab('search')} className={`py-3 ${tab === 'search' ? 'text-iosBlue' : 'text-gray-400'}`}>
            ค้นหา
          </button>
        </div>
      </nav>

      <AppointmentSheet
        open={sheet}
        date={selected}
        courtsInUse={courtsInUse}
        ownersInUse={ownersInUse}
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
