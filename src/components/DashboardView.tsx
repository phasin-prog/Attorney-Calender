import { useMemo } from 'react'
import type { Appointment, CaseStatus, LegalCase } from '../types'
import { CASE_STATUS_LABEL, formatCaseNumber } from '../lib/cases'
import { thaiDateLabel, thaiFullDate, thaiTimeLabel } from '../lib/thai'
import { todayStr } from '../store/useAppointments'
import Icon from './Icon'

interface Props {
  items: Appointment[]
  cases: LegalCase[]
  casesLoaded: boolean
  onGoToday: () => void
  onGoCalendar: () => void
  onGoCases: () => void
  onGoCasesStatus: (status: CaseStatus) => void
  onGoAppointmentsOwner: (owner: string) => void
  onAddAppointment: () => void
  onAddCase: () => void
  onOpenAppointment: (a: Appointment) => void
}

export default function DashboardView({
  items,
  cases,
  casesLoaded,
  onGoToday,
  onGoCalendar,
  onGoCases,
  onGoCasesStatus,
  onGoAppointmentsOwner,
  onAddAppointment,
  onAddCase,
  onOpenAppointment,
}: Props) {
  const today = todayStr()

  const stats = useMemo(() => {
    const active = items.filter((a) => a.status !== 'cancelled')
    const todayCount = active.filter((a) => a.date === today).length
    const upcomingCount = active.filter(
      (a) => a.status !== 'done' && a.date >= today,
    ).length
    const activeCases = cases.filter((c) => c.status === 'active').length
    const pendingCases = cases.filter((c) => c.status === 'pending').length
    const closedCases = cases.filter((c) => c.status === 'closed').length
    return { total: active.length, todayCount, upcomingCount, activeCases, pendingCases, closedCases }
  }, [items, cases, today])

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



  return (
    <div className="flex flex-col gap-4">
      {/* Hero: วันที่วันนี้ + ทางลัดหลัก */}
      <section className="ios-card p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold tracking-[0.04em] text-iosBlue">ภาพรวมสำนักงาน</div>
            <h2 className="mt-1 text-[21px] font-extrabold leading-[1.3] tracking-[-0.015em]">
              {thaiFullDate(today)}
            </h2>
            <div className="mt-1.5 text-[13px] leading-relaxed text-muted">
              วันนี้ <span className="font-bold text-ink">{stats.todayCount}</span> นัด · นัดล่วงหน้า{' '}
              <span className="font-bold text-ink">{stats.upcomingCount}</span> นัด
            </div>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EAF1F8] text-iosBlue">
            <Icon name="layoutDashboard" size={19} />
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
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

      {/* สถิติ: การ์ดเดียวแบ่ง 2x2 ด้วยเส้น hairline (แบบ widget iOS) */}
      <section
        className="grid grid-cols-2 gap-px overflow-hidden rounded-[18px] border border-line bg-line/70 shadow-card"
        aria-label="สถิติ"
      >
        <StatTile
          icon="calendarDays"
          label="นัดหมายวันนี้"
          value={stats.todayCount}
          hint={`ทั้งหมด ${stats.total} นัด`}
          tone="blue"
          onClick={onGoToday}
        />
        <StatTile
          icon="clock"
          label="นัดล่วงหน้า"
          value={stats.upcomingCount}
          hint="นัดที่ยังไม่ถึง"
          tone="ink"
          onClick={onGoCalendar}
        />
        <StatTile
          icon="briefcase"
          label="คดีในระบบ"
          value={cases.length}
          hint={casesLoaded ? `ดำเนินอยู่ ${stats.activeCases}` : 'กำลังโหลด…'}
          tone="blue"
          onClick={onGoCases}
        />
        <StatTile
          icon="alertCircle"
          label="รอพิจารณา"
          value={stats.pendingCases}
          hint={`เสร็จสิ้น ${stats.closedCases} คดี`}
          tone="orange"
          onClick={() => onGoCasesStatus('pending')}
        />
      </section>

      {/* สถานะคดี */}
      <section className="ios-card p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[13px] font-bold text-ink">
            <Icon name="briefcase" size={15} />
            สถานะคดี
          </div>
          <button
            onClick={onGoCases}
            className="inline-flex min-h-[44px] items-center gap-0.5 px-1 text-[12px] font-semibold text-iosBlue"
          >
            ดูทั้งหมด
            <Icon name="chevronRight" size={14} />
          </button>
        </div>
        {cases.length === 0 ? (
          <div className="mt-2 text-[13px] text-muted">ยังไม่มีข้อมูลคดี — เริ่มเพิ่มคดีแรกได้จากปุ่มด้านบน</div>
        ) : (
          <>
            <div className="mt-2 flex h-2 gap-px overflow-hidden rounded-full bg-iosBg">
              {stats.activeCases > 0 && (
                <div className="h-full bg-iosBlue" style={{ flexGrow: stats.activeCases, flexBasis: 0 }} />
              )}
              {stats.pendingCases > 0 && (
                <div className="h-full bg-iosOrange" style={{ flexGrow: stats.pendingCases, flexBasis: 0 }} />
              )}
              {stats.closedCases > 0 && (
                <div className="h-full bg-emerald-500" style={{ flexGrow: stats.closedCases, flexBasis: 0 }} />
              )}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {(
                [
                  ['active', stats.activeCases, 'bg-iosBlue'],
                  ['pending', stats.pendingCases, 'bg-iosOrange'],
                  ['closed', stats.closedCases, 'bg-emerald-500'],
                ] as const
              ).map(([status, count, dot]) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => onGoCasesStatus(status)}
                  aria-label={`ดูคดีสถานะ${CASE_STATUS_LABEL[status]} ${count} คดี`}
                  className="flex min-h-[46px] items-center justify-between gap-1 rounded-[12px] bg-[#F8F6F1] px-2.5 text-left transition-colors active:bg-iosBg"
                >
                  <span className="inline-flex min-w-0 items-center gap-1.5 text-[11.5px] font-semibold text-muted">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
                    <span className="truncate">{CASE_STATUS_LABEL[status]}</span>
                  </span>
                  <span className="shrink-0 text-[15px] font-extrabold tabular-nums text-ink">{count}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </section>

      {/* นัดหมายถัดไป */}
      <section>
        <div className="mb-1 flex items-center justify-between px-1">
          <div className="text-[13px] font-bold text-muted">นัดหมายถัดไป</div>
          <button
            onClick={onGoToday}
            className="inline-flex min-h-[44px] items-center gap-0.5 px-1 text-[12px] font-semibold text-iosBlue"
          >
            ดูตารางวันนี้
            <Icon name="chevronRight" size={14} />
          </button>
        </div>
        {upcoming.length === 0 ? (
          <div className="ios-card px-6 py-8 text-center text-[13px] text-muted">ไม่มีนัดหมายล่วงหน้า</div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {upcoming.map((a) => {
              const [d, mon] = thaiDateLabel(a.date, true).split(' ')
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onOpenAppointment(a)}
                  className="ios-card flex items-center gap-3 p-3.5 text-left transition-transform active:scale-[0.99]"
                >
                  <div className="flex w-[52px] shrink-0 flex-col items-center rounded-[12px] bg-[#F8F6F1] px-1 py-2">
                    <span className="text-[11px] font-bold leading-none text-muted">
                      {d} {mon}
                    </span>
                    <span className="mt-1.5 text-[13px] font-bold leading-none tabular-nums text-iosBlue">
                      {thaiTimeLabel(a.start_time).replace(' น.', '')}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14.5px] font-bold leading-snug">
                      {a.hearing_type || a.client_name}
                    </div>
                    <div className="mt-1 truncate text-[12px] text-muted">
                      {a.court}
                      {a.room ? ` ${a.room}` : ''} · {a.owner}
                    </div>
                  </div>
                  <Icon name="chevronRight" size={16} className="shrink-0 text-muted" />
                </button>
              )
            })}
          </div>
        )}
      </section>

      {/* ภาระงานทนาย */}
      {workload.rows.length > 0 && (
        <section className="ios-card p-4">
          <div className="flex items-center gap-1.5 text-[13px] font-bold text-ink">
            <Icon name="users" size={15} />
            ภาระงานทนาย (นัดที่ยังไม่ถึง)
          </div>
          <div className="mt-2 flex flex-col gap-1">
            {workload.rows.map(([name, count]) => (
              <button
                key={name}
                type="button"
                onClick={() => onGoAppointmentsOwner(name)}
                aria-label={`ดูนัดหมายของ ${name} ${count} นัด`}
                className="flex min-h-[52px] flex-col justify-center rounded-[10px] px-1 py-1 text-left transition-colors active:bg-iosBg"
              >
                <div className="flex items-center justify-between gap-2 text-[13px] font-semibold">
                  <span className="min-w-0 truncate">{name}</span>
                  <span className="inline-flex shrink-0 items-center gap-0.5 tabular-nums text-muted">
                    {count} นัด
                    <Icon name="chevronRight" size={13} />
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-iosBg">
                  <div
                    className="h-full rounded-full bg-iosBlue"
                    style={{ width: `${(count / workload.max) * 100}%` }}
                  />
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* บันทึกคดีล่าสุด */}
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
    </div>
  )
}

function StatTile({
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
    tone === 'blue' ? 'text-iosBlue' : tone === 'orange' ? 'text-iosOrange' : 'text-ink'
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[104px] flex-col items-start bg-white p-4 text-left transition-colors active:bg-[#FAF8F3]"
    >
      <div className="flex items-center gap-1.5 text-[12px] font-semibold text-muted">
        <Icon name={icon} size={14} className={iconClass} />
        {label}
      </div>
      <div className="mt-1.5 text-[26px] font-extrabold leading-none tabular-nums">{value}</div>
      <div className="mt-1.5 text-[11px] text-muted">{hint}</div>
    </button>
  )
}
