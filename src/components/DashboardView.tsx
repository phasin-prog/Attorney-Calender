import { useMemo } from 'react'
import type { Appointment, LegalCase } from '../types'
import { CASE_STATUS_LABEL, formatCaseNumber } from '../lib/cases'
import { thaiDateLabel, thaiFullDate } from '../lib/thai'
import { todayStr } from '../store/useAppointments'
import Icon from './Icon'

interface Props {
  items: Appointment[]
  cases: LegalCase[]
  casesLoaded: boolean
  onGoToday: () => void
  onGoCalendar: () => void
  onGoCases: () => void
  onAddAppointment: () => void
  onAddCase: () => void
  onOpenAppointment: (a: Appointment) => void
}

function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number)
  const t = new Date(y, m - 1, d + days)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`
}

export default function DashboardView({
  items,
  cases,
  casesLoaded,
  onGoToday,
  onGoCalendar,
  onGoCases,
  onAddAppointment,
  onAddCase,
  onOpenAppointment,
}: Props) {
  const today = todayStr()
  const weekEnd = addDays(today, 7)

  const stats = useMemo(() => {
    const active = items.filter((a) => a.status !== 'cancelled')
    const todayCount = active.filter((a) => a.date === today).length
    const weekCount = active.filter((a) => a.date >= today && a.date <= weekEnd).length
    const activeCases = cases.filter((c) => c.status === 'active').length
    const pendingCases = cases.filter((c) => c.status === 'pending').length
    const closedCases = cases.filter((c) => c.status === 'closed').length
    return { total: active.length, todayCount, weekCount, activeCases, pendingCases, closedCases }
  }, [items, cases, today, weekEnd])

  const upcoming = useMemo(
    () =>
      items
        .filter((a) => a.status !== 'cancelled' && a.status !== 'done' && a.date >= today)
        .sort((a, b) => (a.date + a.start_time).localeCompare(b.date + b.start_time))
        .slice(0, 5),
    [items, today],
  )

  const workload = useMemo(() => {
    const map = new Map<string, number>()
    for (const a of items) {
      if (a.status === 'cancelled' || a.status === 'done' || a.date < today) continue
      map.set(a.owner, (map.get(a.owner) ?? 0) + 1)
    }
    const rows = [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
    const max = Math.max(1, ...rows.map((r) => r[1]))
    return { rows, max }
  }, [items, today])

  const recentNotes = useMemo(() => {
    const list: { id: string; caseLabel: string; content: string; author: string; createdAt: string }[] = []
    for (const c of cases) {
      for (const n of c.case_notes ?? []) {
        list.push({
          id: n.id,
          caseLabel: formatCaseNumber(c),
          content: n.content,
          author: n.created_by_name || 'สำนักงาน',
          createdAt: n.created_at,
        })
      }
    }
    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3)
  }, [cases])

  const caseTotal = Math.max(1, cases.length)
  const activeW = Math.round((stats.activeCases / caseTotal) * 100)
  const pendingW = Math.round((stats.pendingCases / caseTotal) * 100)

  return (
    <div className="flex flex-col gap-3.5">
      <section className="rounded-[20px] border border-line bg-white p-4 shadow-card">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[12px] font-bold text-iosBlue">ภาพรวมสำนักงาน</div>
            <div className="mt-0.5 text-[20px] font-extrabold leading-tight tracking-[-0.01em]">
              {thaiFullDate(today)}
            </div>
            <div className="mt-1 text-[13px] leading-relaxed text-muted">
              วันนี้มี {stats.todayCount} นัด · ใน 7 วันข้างหน้า {stats.weekCount} นัด
            </div>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#EAF1F8] text-iosBlue">
            <Icon name="layoutDashboard" size={20} />
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button onClick={onAddAppointment} className="ios-btn bg-ink text-[14px] font-bold text-white">
            <Icon name="plus" size={16} />
            เพิ่มนัดหมาย
          </button>
          <button onClick={onAddCase} className="ios-btn border border-line bg-white text-[14px] font-bold text-iosBlue">
            <Icon name="folder" size={16} />
            เพิ่มคดีใหม่
          </button>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-2.5" aria-label="สถิติ">
        <StatCard
          icon="calendarDays"
          label="นัดหมายวันนี้"
          value={stats.todayCount}
          hint={`ทั้งหมด ${stats.total} นัด`}
          tone="blue"
          onClick={onGoToday}
        />
        <StatCard
          icon="clock"
          label="ใน 7 วันข้างหน้า"
          value={stats.weekCount}
          hint="นัดที่ยังไม่ยกเลิก"
          tone="ink"
          onClick={onGoCalendar}
        />
        <StatCard
          icon="briefcase"
          label="คดีในระบบ"
          value={cases.length}
          hint={casesLoaded ? `ดำเนินอยู่ ${stats.activeCases}` : 'กำลังโหลด…'}
          tone="blue"
          onClick={onGoCases}
        />
        <StatCard
          icon="alertCircle"
          label="รอพิจารณา"
          value={stats.pendingCases}
          hint={`เสร็จสิ้น ${stats.closedCases} คดี`}
          tone="orange"
          onClick={onGoCases}
        />
      </section>

      <section className="ios-card p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[13px] font-bold text-ink">
            <Icon name="briefcase" size={15} />
            สถานะคดี
          </div>
          <button onClick={onGoCases} className="inline-flex min-h-[32px] items-center gap-0.5 text-[12px] font-semibold text-iosBlue">
            ดูทั้งหมด
            <Icon name="chevronRight" size={14} />
          </button>
        </div>
        {cases.length === 0 ? (
          <div className="mt-2 text-[13px] text-muted">ยังไม่มีข้อมูลคดี — เริ่มเพิ่มคดีแรกได้จากปุ่มด้านบน</div>
        ) : (
          <>
            <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-iosBg">
              <div className="bg-iosBlue" style={{ width: `${activeW}%` }} />
              <div className="bg-iosOrange" style={{ width: `${pendingW}%` }} />
              <div className="flex-1 bg-emerald-500" />
            </div>
            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-iosBlue" />
                {CASE_STATUS_LABEL.active} {stats.activeCases}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-iosOrange" />
                {CASE_STATUS_LABEL.pending} {stats.pendingCases}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {CASE_STATUS_LABEL.closed} {stats.closedCases}
              </span>
            </div>
          </>
        )}
      </section>

      <section>
        <div className="mb-1.5 flex items-center justify-between px-1">
          <div className="text-[13px] font-bold text-muted">นัดหมายถัดไป</div>
          <button onClick={onGoToday} className="inline-flex min-h-[32px] items-center gap-0.5 text-[12px] font-semibold text-iosBlue">
            ดูตารางวันนี้
            <Icon name="chevronRight" size={14} />
          </button>
        </div>
        {upcoming.length === 0 ? (
          <div className="ios-card px-6 py-8 text-center text-[13px] text-muted">ไม่มีนัดหมายล่วงหน้า</div>
        ) : (
          <div className="flex flex-col gap-2">
            {upcoming.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => onOpenAppointment(a)}
                className="ios-card flex items-center gap-3 p-3.5 text-left active:scale-[0.99]"
              >
                <div className="flex w-[54px] shrink-0 flex-col items-center rounded-[12px] bg-iosBg px-1 py-1.5">
                  <span className="text-[11px] font-bold text-iosBlue">{thaiDateLabel(a.date, true)}</span>
                  <span className="text-[13px] font-bold tabular-nums">{a.start_time.replace(':', '.')}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15px] font-bold">{a.client_name}</div>
                  <div className="mt-0.5 truncate text-[12px] text-muted">
                    {a.court}
                    {a.room ? ` ${a.room}` : ''} · {a.owner}
                  </div>
                </div>
                <Icon name="chevronRight" size={16} className="shrink-0 text-muted" />
              </button>
            ))}
          </div>
        )}
      </section>

      {workload.rows.length > 0 && (
        <section className="ios-card p-4">
          <div className="flex items-center gap-1.5 text-[13px] font-bold text-ink">
            <Icon name="users" size={15} />
            ภาระงานทนาย (นัดที่ยังไม่ถึง)
          </div>
          <div className="mt-3 flex flex-col gap-2.5">
            {workload.rows.map(([name, count]) => (
              <div key={name}>
                <div className="flex items-center justify-between text-[12px] font-semibold">
                  <span className="truncate">{name}</span>
                  <span className="tabular-nums text-muted">{count} นัด</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-iosBg">
                  <div className="h-full rounded-full bg-iosBlue" style={{ width: `${(count / workload.max) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {recentNotes.length > 0 && (
        <section>
          <div className="mb-1.5 flex items-center gap-1.5 px-1 text-[13px] font-bold text-muted">
            <Icon name="messageSquare" size={14} />
            บันทึกคดีล่าสุด
          </div>
          <div className="flex flex-col gap-2">
            {recentNotes.map((n) => (
              <button key={n.id} onClick={onGoCases} className="ios-card p-3.5 text-left">
                <div className="flex items-center justify-between gap-2 text-[12px] font-bold text-iosBlue">
                  <span className="tabular-nums">{n.caseLabel}</span>
                  <span className="font-medium text-muted">{n.author}</span>
                </div>
                <div className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-ink">{n.content}</div>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="px-1 pb-1 text-center text-[11px] text-muted">
        แตะการ์ดเพื่อดูรายละเอียด · ข้อมูลซิงก์อัตโนมัติเมื่อออนไลน์
      </div>
    </div>
  )
}

function StatCard({
  icon,
  label,
  value,
  hint,
  tone,
  onClick,
}: {
  icon: Parameters<typeof Icon>[0]['name']
  label: string
  value: number
  hint: string
  tone: 'blue' | 'ink' | 'orange'
  onClick: () => void
}) {
  const iconClass =
    tone === 'blue'
      ? 'bg-[#EAF1F8] text-iosBlue'
      : tone === 'orange'
        ? 'bg-[#FBF4E8] text-iosOrange'
        : 'bg-iosBg text-ink'
  return (
    <button
      type="button"
      onClick={onClick}
      className="ios-card flex flex-col items-start gap-2 p-3.5 text-left transition-transform active:scale-[0.98]"
    >
      <div className={`flex h-9 w-9 items-center justify-center rounded-full ${iconClass}`}>
        <Icon name={icon} size={17} />
      </div>
      <div>
        <div className="text-[24px] font-extrabold leading-none tabular-nums">{value}</div>
        <div className="mt-1 text-[12px] font-semibold text-muted">{label}</div>
        <div className="mt-0.5 text-[11px] text-muted">{hint}</div>
      </div>
    </button>
  )
}
