import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { COURTS } from '../data/courts'
import {
  CASE_STATUS_LABEL,
  COURT_LEVEL_LABEL,
  OUR_ROLE_LABEL,
  caseClientName,
  formatCaseNumber,
  linkedAppointments,
} from '../lib/cases'
import { extractPhone } from '../lib/phone'
import { thaiDateLabel, thaiTimeLabel, thaiTimeRange } from '../lib/thai'
import { todayStr } from '../store/useAppointments'
import { useModal } from '../hooks/useModal'
import {
  PROCEDURE_LABEL,
  getStageDef,
  getStageIndex,
  getStages,
} from '../data/caseStages'
import type {
  Appointment,
  CaseCourtLevel,
  CaseOurRole,
  CaseProcedure,
  CaseStatus,
  LegalCase,
  NewLegalCase,
} from '../types'
import Icon from './Icon'
import CaseCategoryPicker from './CaseCategoryPicker'
import CaseProcedureTracker from './CaseProcedure'

interface Props {
  cases: LegalCase[]
  loaded: boolean
  error: string | null
  appointments: Appointment[]
  staff: string[]
  authorName: string
  onAddCase: (d: NewLegalCase) => Promise<LegalCase>
  onUpdateCase: (id: string, patch: Partial<NewLegalCase>) => Promise<void>
  onRemoveCase: (id: string) => Promise<void>
  onAddNote: (caseId: string, content: string, authorName: string) => Promise<void>
  onAddAppointmentForCase?: (c: LegalCase) => void
  onOpenAppointment?: (a: Appointment) => void
  openNewSignal?: number
  openCaseId?: string | null
  onOpenCaseHandled?: () => void
  onCaseRemoved?: (row: LegalCase) => void
  filterPreset?: { status: 'all' | CaseStatus; owner: string; tick: number }
  onFilterPresetApplied?: () => void
  canEdit?: boolean
  onRequireLogin?: () => void
}

const STATUS_STYLE: Record<CaseStatus, string> = {
  active: 'bg-[#EAF1F8] text-iosBlue',
  pending: 'bg-[#FBF4E8] text-iosOrange',
  closed: 'bg-emerald-50 text-emerald-700',
}

export default function CasesView({
  cases,
  loaded,
  error,
  appointments,
  staff,
  authorName,
  onAddCase,
  onUpdateCase,
  onRemoveCase,
  onAddNote,
  onAddAppointmentForCase,
  onOpenAppointment,
  openNewSignal = 0,
  openCaseId = null,
  onOpenCaseHandled,
  onCaseRemoved,
  filterPreset,
  onFilterPresetApplied,
  canEdit = true,
  onRequireLogin,
}: Props) {
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | CaseStatus>('all')
  const [ownerFilter, setOwnerFilter] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<LegalCase | null>(null)
  const lastSignal = useRef(openNewSignal)
  const lastPresetTick = useRef(0)

  // รับตัวกรองที่ส่งมาจากแดชบอร์ด (สถานะคดี / ทนายผู้รับผิดชอบ) แล้วแจ้งให้เคลียร์ preset
  // เพื่อไม่ให้ตัวกรองเก่าถูกนำมาใช้ซ้ำเมื่อสลับแท็บกลับมาหน้าคดีใหม่
  useEffect(() => {
    if (!filterPreset || filterPreset.tick <= 0 || filterPreset.tick === lastPresetTick.current) return
    lastPresetTick.current = filterPreset.tick
    setStatusFilter(filterPreset.status)
    setOwnerFilter(filterPreset.owner)
    onFilterPresetApplied?.()
  }, [filterPreset, onFilterPresetApplied])

  useEffect(() => {
    if (openNewSignal !== lastSignal.current) {
      lastSignal.current = openNewSignal
      if (!canEdit) {
        onRequireLogin?.()
        return
      }
      setEditing(null)
      setFormOpen(true)
    }
  }, [openNewSignal, canEdit, onRequireLogin])

  useEffect(() => {
    if (openCaseId && cases.some((c) => c.id === openCaseId)) {
      setSelectedId(openCaseId)
      onOpenCaseHandled?.()
    }
  }, [openCaseId, cases, onOpenCaseHandled])

  const selected = useMemo(() => cases.find((c) => c.id === selectedId) ?? null, [cases, selectedId])

  const statusCounts = useMemo(() => {
    const c = { all: cases.length, active: 0, pending: 0, closed: 0 }
    for (const k of cases) c[k.status] += 1
    return c
  }, [cases])

  const ownerOptions = useMemo(
    () => [...new Set([...staff, ...cases.map((c) => c.responsible).filter(Boolean)])],
    [staff, cases],
  )

  const hasActiveFilter = Boolean(query.trim() || statusFilter !== 'all' || ownerFilter)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return cases.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false
      if (ownerFilter && c.responsible !== ownerFilter) return false
      if (!q) return true
      const hay = [
        c.case_number,
        formatCaseNumber(c),
        c.plaintiff_name,
        c.defendant_name,
        c.court,
        c.responsible,
        c.category,
        c.client_contact_name ?? '',
        c.client_phone ?? '',
        String(c.case_year),
      ]
        .join(' ')
        .toLowerCase()
      return hay.includes(q)
    })
  }, [cases, query, statusFilter, ownerFilter])

  const openNew = () => {
    if (!canEdit) {
      onRequireLogin?.()
      return
    }
    setEditing(null)
    setFormOpen(true)
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 px-1">
        <div>
          <div className="text-[14px] font-semibold text-muted">ฐานข้อมูลคดี · {cases.length} คดี</div>
        </div>
        {canEdit ? (
          <button onClick={openNew} className="chip-btn border-iosBlue bg-iosBlue text-white active:bg-iosBlue/90">
            <Icon name="plus" size={16} />
            เพิ่มคดี
          </button>
        ) : (
          <span className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-line bg-white px-3.5 text-[12px] font-semibold text-muted">
            <Icon name="lock" size={13} />
            ดูอย่างเดียว
          </span>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-[14px] border border-[#EBD7B4] bg-[#FBF4E8] p-3 text-[12px] leading-relaxed text-iosOrange">
          <Icon name="alertCircle" size={15} className="mt-0.5 shrink-0" />
          {error === 'TABLE_MISSING'
            ? 'ยังไม่ได้สร้างตารางคดีใน Supabase — รันไฟล์ supabase/cases_schema.sql เพื่อซิงก์ข้ามเครื่อง (ตอนนี้บันทึกไว้ในเครื่องนี้ก่อน)'
            : `${error} · ข้อมูลคดียังบันทึกในเครื่องและจะซิงก์ให้ภายหลัง`}
        </div>
      )}

      <div className="relative">
        <Icon
          name="search"
          size={18}
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
        />
        <input
          className="ios-input pl-10"
          placeholder="ค้นหาเลขคดี โจทก์ จำเลย ศาล ทนาย เบอร์โทร"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-0.5">
        {(
          [
            ['all', `ทั้งหมด ${statusCounts.all}`],
            ['active', `${CASE_STATUS_LABEL.active} ${statusCounts.active}`],
            ['pending', `${CASE_STATUS_LABEL.pending} ${statusCounts.pending}`],
            ['closed', `${CASE_STATUS_LABEL.closed} ${statusCounts.closed}`],
          ] as ['all' | CaseStatus, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setStatusFilter(key)}
            aria-pressed={statusFilter === key}
            className={`min-h-[44px] shrink-0 rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${
              statusFilter === key
                ? 'border-iosBlue bg-iosBlue text-white'
                : 'border-line bg-white text-muted'
            }`}
          >
            {label}
          </button>
        ))}
        {ownerOptions.length > 1 && (
          <select
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            aria-label="กรองตามทนายผู้รับผิดชอบ"
            className={`min-h-[44px] shrink-0 rounded-full border px-3 text-[13px] font-semibold outline-none ${
              ownerFilter ? 'border-iosBlue bg-[#EAF1F8] text-iosBlue' : 'border-line bg-white text-muted'
            }`}
          >
            <option value="">ทุกทนาย</option>
            {ownerOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        )}
      </div>

      {!loaded && cases.length === 0 ? (
        <div className="ios-card h-24 animate-pulse" />
      ) : filtered.length === 0 ? (
        <div className="ios-card flex flex-col items-center gap-2 px-6 py-10 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-iosBg text-muted">
            <Icon name="folder" size={22} />
          </div>
          <div className="text-[15px] font-bold">
            {cases.length === 0 ? 'ยังไม่มีข้อมูลคดี' : 'ไม่พบคดีที่ค้นหา'}
          </div>
          <div className="text-[13px] text-muted">
            {cases.length === 0
              ? 'กดปุ่ม “เพิ่มคดี” เพื่อเริ่มบันทึกสำนวน'
              : hasActiveFilter
                ? 'ลองเปลี่ยนคำค้นหรือล้างตัวกรองเพื่อดูคดีทั้งหมด'
                : 'ลองค้นด้วยเลขคดีหรือชื่อคู่ความ'}
          </div>
          {cases.length === 0 ? (
            canEdit && (
              <button onClick={openNew} className="chip-btn mt-1 border-iosBlue bg-iosBlue text-white">
                <Icon name="plus" size={16} />
                เพิ่มคดีแรก
              </button>
            )
          ) : hasActiveFilter ? (
            <button
              onClick={() => {
                setQuery('')
                setStatusFilter('all')
                setOwnerFilter('')
              }}
              className="chip-btn mt-1"
            >
              ล้างตัวกรอง
            </button>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {filtered.map((c) => {
            const linked = linkedAppointments(c, appointments)
            const today = todayStr()
            const upcoming = linked
              .filter((a) => a.date >= today && a.status !== 'done')
              .sort((a, b) => (a.date + a.start_time).localeCompare(b.date + b.start_time))
            const phone = extractPhone(c.client_phone)
            const noteCount = c.case_notes?.length ?? 0
            const stageDef = getStageDef(c.procedure_type, c.stage)
            const stageIdx = getStageIndex(c.procedure_type, c.stage)
            const stageTotal = getStages(c.procedure_type).length
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedId(c.id)}
                className="ios-card flex w-full flex-col gap-3 p-4 text-left transition-transform active:scale-[0.99]"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[12px] font-bold text-iosBlue">
                      <Icon name="briefcase" size={13} />
                      <span className="tabular-nums">{formatCaseNumber(c)}</span>
                    </div>
                    <div className="mt-1 text-[16px] font-bold leading-snug tracking-[-0.005em]">
                      {caseClientName(c) || 'ไม่ระบุคู่ความ'}
                    </div>
                  </div>
                  <span className={`mt-0.5 shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${STATUS_STYLE[c.status]}`}>
                    {CASE_STATUS_LABEL[c.status]}
                  </span>
                </div>

                <div className="flex flex-col gap-1.5 border-t border-line/80 pt-3">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-[3px] w-[50px] shrink-0 text-[11px] font-bold leading-snug text-iosBlue">โจทก์</span>
                    <span className="line-clamp-2 min-w-0 flex-1 text-[13.5px] font-medium leading-relaxed text-ink">
                      {c.plaintiff_name || '—'}
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <span className="mt-[3px] w-[50px] shrink-0 text-[11px] font-bold leading-snug text-iosOrange">จำเลย</span>
                    <span className="line-clamp-2 min-w-0 flex-1 text-[13.5px] font-medium leading-relaxed text-ink">
                      {c.defendant_name || '—'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px] text-muted">
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <Icon name="landmark" size={13} className="shrink-0" />
                    <span className="line-clamp-1">{c.court || 'ไม่ระบุศาล'}</span>
                  </span>
                  <span className="text-[11.5px] font-semibold text-muted/80">{COURT_LEVEL_LABEL[c.court_level]}</span>
                </div>

                {stageDef && (
                  <div className="flex items-start gap-1.5 text-[12px] font-semibold leading-snug text-iosBlue">
                    <Icon name="scale" size={13} className="mt-0.5 shrink-0" />
                    <span className="line-clamp-2">
                      {PROCEDURE_LABEL[c.procedure_type === 'criminal' ? 'criminal' : 'civil']} · ขั้น {stageIdx + 1}/{stageTotal}: {stageDef.label}
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-line/80 pt-2.5 text-[11.5px] font-semibold text-muted">
                  <span className="inline-flex items-center gap-1">
                    <Icon name="user" size={12} />
                    {c.responsible || 'ไม่ระบุทนาย'}
                  </span>
                  {linked.length > 0 && (
                    <span className="inline-flex items-center gap-1 font-bold text-iosBlue">
                      <Icon name="calendar" size={12} />
                      {upcoming.length > 0
                        ? `${upcoming[0].date === today ? 'วันนี้' : thaiDateLabel(upcoming[0].date, true)} ${thaiTimeLabel(upcoming[0].start_time)}`
                        : `${linked.length} นัด`}
                    </span>
                  )}
                  {noteCount > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <Icon name="messageSquare" size={12} />
                      {noteCount} บันทึก
                    </span>
                  )}
                  {phone && (
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Icon name="phone" size={12} />
                      {c.client_phone}
                    </span>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      )}

      {selected && (
        <CaseDetailSheet
          key={selected.id}
          item={selected}
          appointments={appointments}
          onClose={() => setSelectedId(null)}
          onAddNote={onAddNote}
          authorName={authorName}
          canEdit={canEdit}
          onRequireLogin={onRequireLogin}
          onSetStage={(stageKey) => onUpdateCase(selected.id, { stage: stageKey })}
          onEdit={() => {
            if (!canEdit) {
              onRequireLogin?.()
              return
            }
            setEditing(selected)
            setFormOpen(true)
          }}
          onDelete={async () => {
            if (!canEdit) {
              onRequireLogin?.()
              return
            }
            const linked = linkedAppointments(selected, appointments)
            if (linked.length > 0) {
              alert('ไม่สามารถลบคดีที่มีนัดหมายเชื่อมโยงอยู่ได้ — ลบหรือแก้เลขนัดที่เชื่อมก่อน')
              return
            }
            const removed = selected
            if (!window.confirm(`ลบคดี ${formatCaseNumber(removed)}? ข้อมูลจะหายจากทุกเครื่อง`)) return
            await onRemoveCase(removed.id)
            setSelectedId(null)
            onCaseRemoved?.(removed)
          }}
          onAddAppointment={
            onAddAppointmentForCase && canEdit
              ? () => {
                  setSelectedId(null)
                  onAddAppointmentForCase(selected)
                }
              : undefined
          }
          onOpenAppointment={(a) => {
            setSelectedId(null)
            onOpenAppointment?.(a)
          }}
        />
      )}

      {formOpen && canEdit && (
        <CaseFormSheet
          key={editing?.id ?? 'new'}
          initial={editing}
          staff={staff}
          onClose={() => setFormOpen(false)}
          onSave={async (d) => {
            if (editing) {
              await onUpdateCase(editing.id, d)
            } else {
              await onAddCase(d)
            }
            setFormOpen(false)
            setEditing(null)
          }}
        />
      )}
    </div>
  )
}

/* ---------------- รายละเอียดคดี ---------------- */

function CaseDetailSheet({
  item,
  appointments,
  authorName,
  onClose,
  onEdit,
  onDelete,
  onAddNote,
  onAddAppointment,
  onOpenAppointment,
  canEdit,
  onRequireLogin,
  onSetStage,
}: {
  item: LegalCase
  appointments: Appointment[]
  authorName: string
  onClose: () => void
  onEdit: () => void
  onDelete: () => void | Promise<void>
  onAddNote: (caseId: string, content: string, authorName: string) => Promise<void>
  onAddAppointment?: () => void
  onOpenAppointment: (a: Appointment) => void
  canEdit: boolean
  onRequireLogin?: () => void
  onSetStage: (stageKey: string) => void | Promise<void>
}) {
  const panelRef = useModal<HTMLDivElement>(true, onClose)
  const [note, setNote] = useState('')
  const [savingNote, setSavingNote] = useState(false)
  const linked = useMemo(
    () => linkedAppointments(item, appointments).sort((a, b) => b.date.localeCompare(a.date)),
    [item, appointments],
  )
  const phone = extractPhone(item.client_phone)

  const submitNote = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!note.trim() || savingNote) return
    setSavingNote(true)
    await onAddNote(item.id, note, authorName)
    setSavingNote(false)
    setNote('')
  }

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="รายละเอียดคดี">
      <div className="absolute inset-0 bg-black/35" onClick={onClose} />
      <div
        ref={panelRef}
        className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] max-w-md flex-col overflow-hidden rounded-t-[24px] bg-white shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 px-5 pb-2 pt-4">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[12px] font-bold text-iosBlue">
              <Icon name="briefcase" size={13} />
              <span className="tabular-nums">{formatCaseNumber(item)}</span>
            </div>
            <div className="mt-0.5 text-[19px] font-extrabold leading-snug">{caseClientName(item)}</div>
            <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-bold">
              <span className={`rounded-full px-2.5 py-1 ${STATUS_STYLE[item.status]}`}>
                {CASE_STATUS_LABEL[item.status]}
              </span>
              <span className="rounded-full bg-iosBg px-2.5 py-1 text-muted">
                {COURT_LEVEL_LABEL[item.court_level]}
              </span>
              <span className="rounded-full bg-iosBg px-2.5 py-1 text-muted">
                {OUR_ROLE_LABEL[item.our_role]}
              </span>
            </div>
          </div>
          <button onClick={onClose} className="icon-btn shrink-0" aria-label="ปิด" autoFocus>
            <Icon name="x" size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-3">
          <dl className="mt-1 flex flex-col divide-y divide-line">
            <DetailRow icon="landmark" label="ศาล">
              <span className="font-semibold">{item.court || 'ไม่ระบุ'}</span>
            </DetailRow>
            <DetailRow icon="scale" label="คู่ความ">
              <div className="flex flex-col gap-1">
                <div>
                  <span className="text-[12px] font-semibold text-muted">โจทก์: </span>
                  <span className="font-semibold">{item.plaintiff_name || '-'}</span>
                </div>
                <div>
                  <span className="text-[12px] font-semibold text-muted">จำเลย: </span>
                  <span className="font-semibold">{item.defendant_name || '-'}</span>
                </div>
              </div>
            </DetailRow>
            <DetailRow icon="user" label="ทนายผู้รับผิดชอบ">
              <span className="font-semibold">{item.responsible || 'ไม่ระบุ'}</span>
            </DetailRow>
            {item.client_contact_name || item.client_phone ? (
              <DetailRow icon="phone" label="ผู้ติดต่อ / เบอร์โทร">
                <div className="font-semibold">{item.client_contact_name || '-'}</div>
                {item.client_phone ? (
                  phone ? (
                    <a
                      href={`tel:${phone}`}
                      className="mt-1 inline-flex min-h-[40px] items-center gap-1.5 text-[14px] font-semibold text-iosBlue"
                    >
                      <Icon name="phone" size={15} />
                      {item.client_phone}
                    </a>
                  ) : (
                    <div className="mt-0.5 text-[14px] text-muted">{item.client_phone}</div>
                  )
                ) : null}
              </DetailRow>
            ) : null}
            {item.notes ? (
              <DetailRow icon="fileText" label="บันทึกย่อ">
                <div className="whitespace-pre-wrap rounded-xl bg-iosBg p-3 text-[14px] leading-relaxed">
                  {item.notes}
                </div>
              </DetailRow>
            ) : null}
          </dl>

          <CaseProcedureTracker item={item} canEdit={canEdit} onSetStage={onSetStage} />

          <div className="mt-4">
              <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-muted">
                <Icon name="calendar" size={14} />
                นัดหมายในคดีนี้ ({linked.length})
              </div>
              {linked.length === 0 && (
                <div className="rounded-[14px] border border-dashed border-line px-3 py-3 text-center text-[13px] text-muted">
                  ยังไม่มีนัดหมายที่เชื่อมกับคดีนี้
                </div>
              )}
              <div className="flex flex-col gap-2">
                {linked.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => onOpenAppointment(a)}
                    className="flex items-center justify-between gap-2 rounded-[14px] border border-line bg-white p-3 text-left active:bg-iosBg"
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold tabular-nums text-iosBlue">
                        {thaiDateLabel(a.date, true)} · {thaiTimeRange(a.start_time, a.end_time)}
                      </div>
                      <div className="truncate text-[13px] text-muted">
                        {a.court}
                        {a.room ? ` ${a.room}` : ''} · {a.owner}
                      </div>
                    </div>
                    <Icon name="chevronRight" size={16} className="shrink-0 text-muted" />
                  </button>
                ))}
              </div>
          </div>

          <div className="mt-4">
            <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-muted">
              <Icon name="messageSquare" size={14} />
              บันทึกความคืบหน้า ({item.case_notes?.length ?? 0})
            </div>
            {canEdit ? (
              <form onSubmit={submitNote} className="flex flex-col gap-2">
                <textarea
                  className="ios-input min-h-[76px]"
                  placeholder="พิมพ์บันทึกความคืบหน้าของคดี…"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                <button
                  type="submit"
                  disabled={!note.trim() || savingNote}
                  className="ios-btn self-end bg-iosBlue px-4 text-[14px] font-bold text-white"
                >
                  {savingNote ? 'กำลังบันทึก…' : 'เพิ่มบันทึก'}
                </button>
              </form>
            ) : (
              <button
                onClick={() => onRequireLogin?.()}
                className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[14px] border border-line bg-[#F8F6F1] text-[13px] font-semibold text-muted"
              >
                <Icon name="lock" size={14} />
                เข้าสู่ระบบเพื่อเพิ่มบันทึก
              </button>
            )}
            <div className="mt-2 flex flex-col gap-2">
              {(item.case_notes ?? []).map((n) => (
                <div key={n.id} className="rounded-[14px] bg-[#F8F6F1] p-3">
                  <div className="whitespace-pre-wrap text-[14px] leading-relaxed">{n.content}</div>
                  <div className="mt-1.5 text-[11px] text-muted">
                    {n.created_by_name || 'สำนักงาน'} ·{' '}
                    {new Date(n.created_at).toLocaleString('th-TH', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
              ))}
              {(item.case_notes?.length ?? 0) === 0 && (
                <div className="text-[13px] text-muted">ยังไม่มีบันทึกความคืบหน้า</div>
              )}
            </div>
          </div>
        </div>

        {canEdit ? (
          <div className="flex flex-col gap-2 border-t border-line px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
            {onAddAppointment && (
              <button onClick={onAddAppointment} className="ios-btn w-full bg-ink font-bold text-white">
                <Icon name="plus" size={17} />
                เพิ่มนัดหมายในคดีนี้
              </button>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button onClick={onEdit} className="ios-btn bg-iosBg font-bold text-iosBlue">
                <Icon name="edit" size={17} />
                แก้ไขคดี
              </button>
              <button
                onClick={() => void onDelete()}
                className="ios-btn bg-white font-semibold text-muted ring-1 ring-inset ring-line"
              >
                <Icon name="trash" size={16} />
                ลบคดี
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-1.5 border-t border-line px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 text-[13px] text-muted">
            <Icon name="lock" size={14} />
            โหมดดูอย่างเดียว — แก้ไขคดีไม่ได้
          </div>
        )}
      </div>
    </div>
  )
}

function DetailRow({
  icon,
  label,
  children,
}: {
  icon: Parameters<typeof Icon>[0]['name']
  label: string
  children: ReactNode
}) {
  return (
    <div className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-iosBg text-muted">
        <Icon name={icon} size={15} />
      </div>
      <div className="min-w-0 flex-1">
        <dt className="text-[11px] font-bold text-muted">{label}</dt>
        <dd className="mt-0.5 text-[15px]">{children}</dd>
      </div>
    </div>
  )
}

/* ---------------- ฟอร์มเพิ่ม/แก้ไขคดี ---------------- */

function CaseFormSheet({
  initial,
  staff,
  onClose,
  onSave,
}: {
  initial: LegalCase | null
  staff: string[]
  onClose: () => void
  onSave: (d: NewLegalCase) => Promise<void>
}) {
  const panelRef = useModal<HTMLDivElement>(true, onClose)
  const currentBE = new Date().getFullYear() + 543
  const [category, setCategory] = useState(initial?.category ?? 'พ.')
  const [procedureType, setProcedureType] = useState<CaseProcedure>(
    initial?.procedure_type === 'criminal' ? 'criminal' : 'civil',
  )
  const [stage, setStage] = useState(initial?.stage ?? '')
  const [caseNumber, setCaseNumber] = useState(initial?.case_number ?? '')
  const [caseYear, setCaseYear] = useState(initial?.case_year ?? currentBE)
  const [court, setCourt] = useState(initial?.court ?? '')
  const [courtLevel, setCourtLevel] = useState<CaseCourtLevel>(initial?.court_level ?? 'first_instance')
  const [ourRole, setOurRole] = useState<CaseOurRole>(initial?.our_role ?? 'plaintiff_lawyer')
  const [plaintiff, setPlaintiff] = useState(initial?.plaintiff_name ?? '')
  const [defendant, setDefendant] = useState(initial?.defendant_name ?? '')
  const [responsible, setResponsible] = useState(initial?.responsible ?? '')
  const [status, setStatus] = useState<CaseStatus>(initial?.status ?? 'active')
  const [contactName, setContactName] = useState(initial?.client_contact_name ?? '')
  const [phone, setPhone] = useState(initial?.client_phone ?? '')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [saving, setSaving] = useState(false)

  const valid = Boolean(
    category.trim() && caseNumber.trim() && plaintiff.trim() && defendant.trim() && court.trim() && responsible.trim(),
  )
  const years = Array.from({ length: 8 }, (_, i) => currentBE - 2 + i)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!valid || saving) return
    setSaving(true)
    await onSave({
      category,
      procedure_type: procedureType,
      stage: stage || '',
      case_number: caseNumber.trim(),
      case_year: caseYear,
      court: court.trim(),
      court_level: courtLevel,
      our_role: ourRole,
      plaintiff_name: plaintiff.trim(),
      defendant_name: defendant.trim(),
      responsible: responsible.trim(),
      status,
      client_contact_name: contactName.trim(),
      client_phone: phone.trim(),
      notes: notes.trim(),
    })
    setSaving(false)
  }

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={initial ? 'แก้ไขคดี' : 'เพิ่มคดี'}>
      <div className="absolute inset-0 bg-black/35" onClick={onClose} />
      <div
        ref={panelRef}
        className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] max-w-md flex-col overflow-hidden rounded-t-[24px] bg-white shadow-xl"
      >
        <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-3">
          <div className="text-[18px] font-extrabold tracking-[-0.01em]">
            {initial ? 'แก้ไขข้อมูลคดี' : 'เพิ่มคดีใหม่'}
          </div>
          <button type="button" onClick={onClose} className="icon-btn shrink-0" aria-label="ปิด">
            <Icon name="x" size={18} />
          </button>
        </div>

        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-4 pb-3 pt-1">
            <div>
              <FieldLabel htmlFor="case-category">ประเภทคดี (เลือกจากรายการ หรือพิมพ์เอง) *</FieldLabel>
              <CaseCategoryPicker
                id="case-category"
                value={category}
                onChange={(abbr, option) => {
                  setCategory(abbr)
                  if (!option) return
                  // เลือกประเภทกลุ่มความอาญา/ความแพ่ง → ตั้งแนวทางการดำเนินคดีให้อัตโนมัติ
                  const nextTrack: CaseProcedure | null = option.group.startsWith('ก.')
                    ? 'criminal'
                    : option.group.startsWith('ข.')
                      ? 'civil'
                      : null
                  if (nextTrack && nextTrack !== procedureType) {
                    setProcedureType(nextTrack)
                    setStage('')
                  }
                }}
              />
              <div className="mt-1 text-[11px] leading-relaxed text-muted">
                อักษรย่อตามประกาศสำนักศาลยุติธรรม พ.ศ. ๒๕๖๑ (ถึงฉบับที่ ๕ พ.ศ. ๒๕๖๗) · คดีที่ยื่นผ่านระบบ e-Filing
                ให้เติม E ท้ายอักษรย่อ และคดีผู้บริโภคออนไลน์เติม EC
              </div>
            </div>

            <div>
              <FieldLabel>แนวทางการดำเนินคดี *</FieldLabel>
              <div className="grid grid-cols-2 gap-2" role="group" aria-label="แนวทางการดำเนินคดี">
                {(['civil', 'criminal'] as CaseProcedure[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={procedureType === t}
                    onClick={() => {
                      if (procedureType === t) return
                      setProcedureType(t)
                      setStage('')
                    }}
                    className={`ios-btn text-[15px] ${
                      procedureType === t
                        ? 'bg-iosBlue text-white'
                        : 'border border-line bg-[#F8F6F1] text-ink'
                    }`}
                  >
                    <Icon name={t === 'civil' ? 'scale' : 'shield'} size={17} />
                    {PROCEDURE_LABEL[t]}
                  </button>
                ))}
              </div>
              <div className="mt-2.5">
                <FieldLabel htmlFor="case-stage">ขั้นตอนปัจจุบัน</FieldLabel>
                <select
                  id="case-stage"
                  className="ios-input"
                  value={stage}
                  onChange={(e) => setStage(e.target.value)}
                >
                  <option value="">— ยังไม่ระบุขั้นตอน —</option>
                  {getStages(procedureType).map((s, i) => (
                    <option key={s.key} value={s.key}>
                      {i + 1}. {s.label}
                    </option>
                  ))}
                </select>
                {(() => {
                  const def = getStageDef(procedureType, stage)
                  return def ? (
                    <div className="mt-1.5 rounded-[12px] bg-iosBg p-2.5 text-[12px] leading-relaxed text-muted">
                      {def.detail}
                    </div>
                  ) : null
                })()}
              </div>
            </div>

            <div className="grid grid-cols-[1fr_120px] gap-2">
              <div>
                <FieldLabel htmlFor="case-number">เลขคดีดำ *</FieldLabel>
                <input
                  id="case-number"
                  className="ios-input"
                  placeholder="เช่น 123"
                  value={caseNumber}
                  onChange={(e) => setCaseNumber(e.target.value)}
                  autoFocus
                />
              </div>
              <div>
                <FieldLabel htmlFor="case-year">ปี (พ.ศ.)</FieldLabel>
                <select
                  id="case-year"
                  className="ios-input"
                  value={caseYear}
                  onChange={(e) => setCaseYear(Number(e.target.value))}
                >
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="case-court">ศาล *</FieldLabel>
              <input
                id="case-court"
                className="ios-input"
                list="case-court-options"
                placeholder="พิมพ์ชื่อศาลหรือเลือก…"
                value={court}
                onChange={(e) => setCourt(e.target.value)}
              />
              <datalist id="case-court-options">
                {COURTS.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <FieldLabel>ระดับศาล</FieldLabel>
                <select
                  className="ios-input"
                  value={courtLevel}
                  onChange={(e) => setCourtLevel(e.target.value as CaseCourtLevel)}
                  aria-label="ระดับศาล"
                >
                  {(Object.keys(COURT_LEVEL_LABEL) as CaseCourtLevel[]).map((k) => (
                    <option key={k} value={k}>
                      {COURT_LEVEL_LABEL[k]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <FieldLabel>สถานะคดี</FieldLabel>
                <select
                  className="ios-input"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as CaseStatus)}
                  aria-label="สถานะคดี"
                >
                  {(Object.keys(CASE_STATUS_LABEL) as CaseStatus[]).map((k) => (
                    <option key={k} value={k}>
                      {CASE_STATUS_LABEL[k]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <FieldLabel>ฝ่ายของเรา</FieldLabel>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(OUR_ROLE_LABEL) as CaseOurRole[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={ourRole === k}
                    onClick={() => setOurRole(k)}
                    className={`min-h-[44px] rounded-[12px] px-2 text-[13px] font-semibold transition-colors ${
                      ourRole === k ? 'bg-iosBlue text-white' : 'border border-line bg-[#F8F6F1] text-ink'
                    }`}
                  >
                    {OUR_ROLE_LABEL[k]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="case-plaintiff">ชื่อโจทก์ *</FieldLabel>
              <input
                id="case-plaintiff"
                className="ios-input"
                placeholder="ชื่อบุคคล / บริษัท โจทก์"
                value={plaintiff}
                onChange={(e) => setPlaintiff(e.target.value)}
              />
            </div>

            <div>
              <FieldLabel htmlFor="case-defendant">ชื่อจำเลย *</FieldLabel>
              <input
                id="case-defendant"
                className="ios-input"
                placeholder="ชื่อบุคคล / บริษัท จำเลย"
                value={defendant}
                onChange={(e) => setDefendant(e.target.value)}
              />
            </div>

            <div>
              <FieldLabel htmlFor="case-responsible">ทนายผู้รับผิดชอบ *</FieldLabel>
              {staff.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-2">
                  {staff.map((s) => (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={responsible === s}
                      onClick={() => setResponsible(s)}
                      className={`min-h-[42px] rounded-full px-4 text-[13px] font-semibold transition-colors ${
                        responsible === s ? 'bg-ink text-white' : 'border border-line bg-[#F8F6F1] text-ink'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
              <input
                id="case-responsible"
                className="ios-input"
                placeholder="หรือพิมพ์ชื่อทนาย"
                value={responsible}
                onChange={(e) => setResponsible(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <FieldLabel htmlFor="case-contact">ผู้ติดต่อฝ่ายลูกความ</FieldLabel>
                <input
                  id="case-contact"
                  className="ios-input"
                  placeholder="ชื่อผู้ติดต่อ"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel htmlFor="case-phone">เบอร์โทร</FieldLabel>
                <input
                  id="case-phone"
                  className="ios-input"
                  type="tel"
                  inputMode="tel"
                  placeholder="08x-xxx-xxxx"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="case-notes">บันทึกย่อ / รายละเอียดคดี</FieldLabel>
              <textarea
                id="case-notes"
                className="ios-input min-h-[88px]"
                placeholder="สรุปข้อเท็จจริง เตรียมพยาน ฯลฯ"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          <div className="border-t border-line bg-white px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
            {!valid && (
              <div className="mb-2 text-[12px] text-muted">กรอกประเภทคดี เลขคดี ศาล ชื่อโจทก์ จำเลย และทนายผู้รับผิดชอบ</div>
            )}
            <button
              type="submit"
              disabled={!valid || saving}
              className="ios-btn w-full min-h-[52px] bg-ink text-[16px] font-bold text-white"
            >
              {saving ? 'กำลังบันทึก…' : initial ? 'บันทึกการแก้ไข' : 'บันทึกคดี'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function FieldLabel({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-[12px] font-semibold text-muted">
      {children}
    </label>
  )
}
