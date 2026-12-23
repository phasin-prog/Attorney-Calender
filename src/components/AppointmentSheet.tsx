import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { COURTS } from '../data/courts'
import type { Appointment, LegalCase, NewAppointment, Side } from '../types'
import { thaiTimeLabel, thaiTimeWords } from '../lib/thai'
import { caseClientName, formatCaseNumber } from '../lib/cases'
import {
  HEARING_SUGGESTIONS,
  cleanNames,
  deriveClientName,
  getAppointmentParties,
  type AppointmentParties,
} from '../lib/appointments'
import { getStageDef } from '../data/caseStages'
import { useModal } from '../hooks/useModal'
import ThaiDateField from './ThaiDateField'
import PartyListEditor from './PartyListEditor'
import Icon from './Icon'

interface Props {
  open: boolean
  date: string
  initial: Appointment | null
  staff: string[]
  onAddStaff: (name: string) => void
  courtsInUse: string[]
  allItems: Appointment[]
  cases?: LegalCase[]
  casesLoaded?: boolean
  prefill?: {
    client_name: string
    court: string
    case_no: string
    plaintiffs?: string[]
    defendants?: string[]
    petitioners?: string[]
    objectors?: string[]
  } | null
  onClose: () => void
  onSave: (d: NewAppointment) => Promise<void>
}

function overlap(aS: string, aE: string, bS: string, bE: string): boolean {
  return aS < bE && bS < aE
}

const EMPTY_PARTIES: AppointmentParties = { plaintiffs: [], defendants: [], petitioners: [], objectors: [] }

/** แปลงนัดเดิมเป็นชุดรายชื่อสำหรับฟอร์ม (ข้อมูลเก่าที่มีแค่ client_name จะถูกย้ายเข้ารายชื่อโจทก์) */
function editParties(a: Appointment): AppointmentParties {
  const p = getAppointmentParties(a)
  const structured = { plaintiffs: p.plaintiffs, defendants: p.defendants, petitioners: p.petitioners, objectors: p.objectors }
  if (structured.plaintiffs.length || structured.defendants.length || structured.petitioners.length || structured.objectors.length) {
    return structured
  }
  return p.legacyName ? { ...EMPTY_PARTIES, plaintiffs: [p.legacyName] } : EMPTY_PARTIES
}

function partyKey(p: AppointmentParties): string {
  return [p.plaintiffs.join('\u0001'), p.defendants.join('\u0001'), p.petitioners.join('\u0001'), p.objectors.join('\u0001')].join('\u0002')
}

const LAST_OWNER_KEY = 'lawyer-appts-last-owner-v1'
function loadLastOwner(): string {
  try {
    return localStorage.getItem(LAST_OWNER_KEY) ?? ''
  } catch {
    return ''
  }
}
function saveLastOwner(name: string): void {
  try {
    localStorage.setItem(LAST_OWNER_KEY, name)
  } catch {
    /* ignore */
  }
}

export default function AppointmentSheet({
  open,
  date,
  initial,
  staff,
  onAddStaff,
  courtsInUse,
  allItems,
  cases = [],
  casesLoaded = true,
  prefill = null,
  onClose,
  onSave,
}: Props) {
  const [step, setStep] = useState<'choose' | 'form'>(initial || prefill ? 'form' : 'choose')
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null)
  const [manualEntry, setManualEntry] = useState(false)
  const [caseQuery, setCaseQuery] = useState('')
  const [plaintiffs, setPlaintiffs] = useState<string[]>([])
  const [defendants, setDefendants] = useState<string[]>([])
  const [petitioners, setPetitioners] = useState<string[]>([])
  const [objectors, setObjectors] = useState<string[]>([])
  const [extraPartiesOpen, setExtraPartiesOpen] = useState(false)
  const [side, setSide] = useState<Side>('')
  const [day, setDay] = useState(date)
  const [start, setStart] = useState('09:00')
  const [end, setEnd] = useState('10:00')
  const [owner, setOwner] = useState('')
  const [newLawyer, setNewLawyer] = useState('')
  const [court, setCourt] = useState('')
  const [courtOpen, setCourtOpen] = useState(false)
  const [courtActive, setCourtActive] = useState(0)
  const [room, setRoom] = useState('')
  const [caseNo, setCaseNo] = useState('')
  const [hearingType, setHearingType] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [clashAck, setClashAck] = useState(false)
  const courtBoxRef = useRef<HTMLDivElement>(null)

  const parties: AppointmentParties = {
    plaintiffs: cleanNames(plaintiffs),
    defendants: cleanNames(defendants),
    petitioners: cleanNames(petitioners),
    objectors: cleanNames(objectors),
  }
  const hasParty =
    parties.plaintiffs.length + parties.defendants.length + parties.petitioners.length + parties.objectors.length > 0
  const extraPartyCount = parties.petitioners.length + parties.objectors.length

  const dirty =
    step === 'choose'
      ? false
      : initial
        ? partyKey(parties) !== partyKey(editParties(initial)) ||
          side !== initial.side ||
          day !== initial.date ||
          start !== initial.start_time ||
          end !== initial.end_time ||
          owner !== initial.owner ||
          court !== initial.court ||
          room !== (initial.room ?? '') ||
          caseNo !== (initial.case_no ?? '') ||
          hearingType !== (initial.hearing_type ?? '') ||
          note !== (initial.note ?? '')
        : Boolean(
            hasParty ||
              court.trim() ||
              room.trim() ||
              caseNo.trim() ||
              hearingType.trim() ||
              note.trim() ||
              side,
          )

  const requestClose = () => {
    if (saving) return
    if (dirty && !window.confirm('ข้อมูลที่กรอกยังไม่ถูกบันทึก ต้องการปิดหรือไม่?')) return
    onClose()
  }
  const panelRef = useModal<HTMLDivElement>(open, requestClose)

  // reset ฟอร์มเฉพาะตอนเปิด/เปลี่ยนรายการที่แก้ — ห้ามผูกกับ staff ไม่งั้นเพิ่มทนายแล้วข้อมูลที่พิมพ์ไว้หาย
  useEffect(() => {
    if (!open) return
    setCaseQuery('')
    setNewLawyer('')
    setCourtOpen(false)
    setCourtActive(0)
    setClashAck(false)
    if (initial) {
      setStep('form')
      setSelectedCaseId(null)
      setManualEntry(false)
      const p = editParties(initial)
      setPlaintiffs(p.plaintiffs)
      setDefendants(p.defendants)
      setPetitioners(p.petitioners)
      setObjectors(p.objectors)
      setExtraPartiesOpen(p.petitioners.length + p.objectors.length > 0)
      setSide(initial.side)
      setDay(initial.date)
      setStart(initial.start_time)
      setEnd(initial.end_time)
      setOwner(initial.owner)
      setCourt(initial.court)
      setRoom(initial.room ?? '')
      setCaseNo(initial.case_no ?? '')
      setHearingType(initial.hearing_type ?? '')
      setNote(initial.note ?? '')
    } else {
      setDay(date)
      const remembered = loadLastOwner()
      setOwner(remembered && staff.includes(remembered) ? remembered : '')
      if (prefill) {
        const match = cases.find(
          (c) =>
            formatCaseNumber(c) === prefill.case_no ||
            caseClientName(c) === prefill.client_name,
        )
        setStep('form')
        setSelectedCaseId(match?.id ?? null)
        setManualEntry(!match)
        setSide(
          match?.our_role === 'defendant_lawyer'
            ? 'defendant'
            : match?.our_role === 'plaintiff_lawyer'
              ? 'plaintiff'
              : '',
        )
        const pf: AppointmentParties = match
          ? {
              plaintiffs: cleanNames([match.plaintiff_name]),
              defendants: cleanNames([match.defendant_name]),
              petitioners: [],
              objectors: [],
            }
          : {
              plaintiffs: cleanNames(prefill.plaintiffs),
              defendants: cleanNames(prefill.defendants),
              petitioners: cleanNames(prefill.petitioners),
              objectors: cleanNames(prefill.objectors),
            }
        if (
          pf.plaintiffs.length + pf.defendants.length + pf.petitioners.length + pf.objectors.length === 0 &&
          prefill.client_name.trim()
        ) {
          pf.plaintiffs = [prefill.client_name.trim()]
        }
        setPlaintiffs(pf.plaintiffs)
        setDefendants(pf.defendants)
        setPetitioners(pf.petitioners)
        setObjectors(pf.objectors)
        setExtraPartiesOpen(pf.petitioners.length + pf.objectors.length > 0)
        setCourt(prefill.court)
        setCaseNo(prefill.case_no)
        setRoom('')
        setHearingType('')
        setNote('')
      } else {
        // เพิ่มนัดใหม่: ต้องเลือกคดีจากฐานข้อมูลก่อน (หรือกดพิมพ์เองถ้าไม่มีคดี)
        setStep('choose')
        setSelectedCaseId(null)
        setManualEntry(false)
        setPlaintiffs([])
        setDefendants([])
        setPetitioners([])
        setObjectors([])
        setExtraPartiesOpen(false)
        setSide('')
        setCourt('')
        setRoom('')
        setCaseNo('')
        setHearingType('')
        setNote('')
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial, date])

  const filteredCases = useMemo(() => {
    const q = caseQuery.trim().toLowerCase()
    if (!q) return cases
    return cases.filter((c) =>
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
      ]
        .join(' ')
        .toLowerCase()
        .includes(q),
    )
  }, [cases, caseQuery])

  const selectedCase = selectedCaseId ? cases.find((c) => c.id === selectedCaseId) ?? null : null

  const applyCase = (c: LegalCase) => {
    setSelectedCaseId(c.id)
    setManualEntry(false)
    setPlaintiffs(cleanNames([c.plaintiff_name]))
    setDefendants(cleanNames([c.defendant_name]))
    setPetitioners([])
    setObjectors([])
    setCourt(c.court)
    setCaseNo(formatCaseNumber(c))
    setSide(
      c.our_role === 'defendant_lawyer'
        ? 'defendant'
        : c.our_role === 'plaintiff_lawyer'
          ? 'plaintiff'
          : '',
    )
    setCourtOpen(false)
    setCourtActive(0)
    setStep('form')
  }

  const startManual = () => {
    setSelectedCaseId(null)
    setManualEntry(true)
    setPlaintiffs([])
    setDefendants([])
    setPetitioners([])
    setObjectors([])
    setExtraPartiesOpen(false)
    setCourt('')
    setCaseNo('')
    setSide('')
    setHearingType('')
    setStep('form')
  }

  const courtOptions = useMemo(() => {
    const q = court.trim()
    const all = [...new Set([...courtsInUse, ...COURTS])]
    if (!q) return all.slice(0, 8)
    return all.filter((c) => c.includes(q)).slice(0, 8)
  }, [court, courtsInUse])

  // ตัวเลือก "นัดอะไร": ขั้นตอนปัจจุบันของคดีที่เลือก + รายการที่พบบ่อย
  const hearingOptions = useMemo(() => {
    const list: string[] = []
    if (selectedCase) {
      const stageLabel = getStageDef(selectedCase.procedure_type, selectedCase.stage)?.label
      if (stageLabel) list.push(stageLabel)
    }
    for (const h of HEARING_SUGGESTIONS) {
      if (!list.includes(h)) list.push(h)
    }
    return list.slice(0, 9)
  }, [selectedCase])

  useEffect(() => {
    setCourtActive(0)
  }, [court])

  useEffect(() => {
    if (!courtOpen) return
    const onDown = (e: PointerEvent) => {
      if (courtBoxRef.current && !courtBoxRef.current.contains(e.target as Node)) setCourtOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [courtOpen])

  if (!open) return null

  const invalidRange = end <= start
  const conflicts = allItems.filter(
    (x) =>
      x.id !== initial?.id &&
      x.status !== 'cancelled' &&
      x.date === day &&
      overlap(start, end, x.start_time, x.end_time),
  )
  const clash = !invalidRange && conflicts.length > 0
  const canSave =
    hasParty &&
    Boolean(court.trim() && owner.trim()) &&
    !saving &&
    !invalidRange &&
    (!clash || clashAck)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSave) return
    setSaving(true)
    const cleaned: AppointmentParties = {
      plaintiffs: cleanNames(plaintiffs),
      defendants: cleanNames(defendants),
      petitioners: cleanNames(petitioners),
      objectors: cleanNames(objectors),
    }
    const clientName = deriveClientName(
      cleaned,
      side,
      initial?.client_name ?? prefill?.client_name ?? '',
    )
    await onSave({
      client_name: clientName,
      date: day,
      start_time: start,
      end_time: end,
      side,
      owner: owner.trim(),
      court: court.trim(),
      room: room.trim() || undefined,
      case_no: caseNo.trim() || undefined,
      hearing_type: hearingType.trim() || undefined,
      plaintiffs: cleaned.plaintiffs,
      defendants: cleaned.defendants,
      petitioners: cleaned.petitioners,
      objectors: cleaned.objectors,
      note: note.trim() || undefined,
      status: 'confirmed',
    })
    saveLastOwner(owner.trim())
    setSaving(false)
    setPlaintiffs([])
    setDefendants([])
    setPetitioners([])
    setObjectors([])
    setSide('')
    setCourt('')
    setRoom('')
    setCaseNo('')
    setHearingType('')
    setNote('')
    onClose()
  }

  const firstClash = conflicts[0]

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={initial ? 'แก้ไขนัด' : 'เพิ่มนัดใหม่'}>
      <div className="absolute inset-0 bg-black/35" onClick={requestClose} />
      <div
        ref={panelRef}
        className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] max-w-md flex-col overflow-hidden rounded-t-[24px] bg-white shadow-xl"
      >
        <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-3">
          <div className="min-w-0">
            <div className="text-[18px] font-extrabold tracking-[-0.01em]">
              {initial ? 'แก้ไขนัดหมาย' : 'เพิ่มนัดหมายใหม่'}
            </div>
          </div>
          <button type="button" onClick={requestClose} className="icon-btn shrink-0" aria-label="ปิด">
            <Icon name="x" size={18} />
          </button>
        </div>

        {step === 'choose' && !initial ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="px-4 pb-3 pt-1">
              <div className="mb-1.5 text-[12px] font-semibold text-muted">
                ขั้นที่ 1: เลือกคดีจากฐานข้อมูล *
              </div>
              <div className="relative">
                <Icon
                  name="search"
                  size={18}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                />
                <input
                  className="ios-input pl-10"
                  placeholder="ค้นหาเลขคดี โจทก์ จำเลย ศาล ทนาย"
                  value={caseQuery}
                  onChange={(e) => setCaseQuery(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="mt-1.5 text-[11px] leading-relaxed text-muted">
                ต้องเลือกคดีก่อนเพิ่มนัดเพื่อผูกข้อมูลลูกความ/ศาล/เลขคดีอัตโนมัติ — ถ้าไม่มีคดีในระบบให้กดพิมพ์เองด้านล่าง
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
              {!casesLoaded ? (
                <div className="flex flex-col gap-2" aria-busy="true">
                  <div className="ios-card h-20 animate-pulse" />
                  <div className="ios-card h-20 animate-pulse" />
                  <div className="ios-card h-20 animate-pulse" />
                </div>
              ) : cases.length === 0 ? (
                <div className="ios-card flex flex-col items-center gap-2 px-5 py-8 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-iosBg text-muted">
                    <Icon name="folder" size={22} />
                  </div>
                  <div className="text-[15px] font-bold">ยังไม่มีข้อมูลคดีในระบบ</div>
                  <div className="text-[13px] leading-relaxed text-muted">
                    เพิ่มคดีในแท็บ “คดี” ก่อนเพื่อเชื่อมข้อมูล หรือกดพิมพ์ข้อมูลนัดเอง
                  </div>
                </div>
              ) : filteredCases.length === 0 ? (
                <div className="ios-card flex flex-col items-center gap-2 px-5 py-8 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-iosBg text-muted">
                    <Icon name="search" size={22} />
                  </div>
                  <div className="text-[15px] font-bold">ไม่พบคดีที่ค้นหา</div>
                  <div className="text-[13px] text-muted">ลองค้นด้วยเลขคดีหรือชื่อคู่ความ</div>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {filteredCases.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => applyCase(c)}
                      className="ios-card flex w-full flex-col gap-1.5 p-3.5 text-left transition-transform active:scale-[0.99]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[12px] font-bold text-iosBlue tabular-nums">
                            {formatCaseNumber(c)}
                          </div>
                          <div className="mt-0.5 truncate text-[15px] font-bold">
                            {caseClientName(c)}
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#EAF1F8] px-2.5 py-1 text-[11px] font-bold text-iosBlue">
                          เลือกคดีนี้
                        </span>
                      </div>
                      <div className="flex items-start gap-1.5 text-[12px] text-muted">
                        <Icon name="mapPin" size={13} className="mt-0.5 shrink-0" />
                        <span className="line-clamp-1">{c.court || 'ไม่ระบุศาล'}</span>
                      </div>
                      <div className="truncate text-[12px] text-muted">
                        โจทก์: {c.plaintiff_name} · จำเลย: {c.defendant_name}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-line bg-white px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
              {casesLoaded && (
                <button
                  type="button"
                  onClick={startManual}
                  className="ios-btn w-full border border-line bg-white text-[14px] font-bold text-ink"
                >
                  {cases.length === 0 ? 'พิมพ์ข้อมูลนัดเอง (ไม่เชื่อมคดี)' : 'ไม่พบคดีในระบบ? พิมพ์ข้อมูลนัดเอง'}
                </button>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-4 pb-3 pt-1">
              {/* 1. ศาล */}
              <div>
                <FieldLabel htmlFor="appt-court">ศาล / สถานที่ *</FieldLabel>
                <div className="relative" ref={courtBoxRef}>
                  <input
                    id="appt-court"
                    className="ios-input"
                    role="combobox"
                    aria-expanded={courtOpen && courtOptions.length > 0}
                    aria-controls="court-listbox"
                    aria-autocomplete="list"
                    aria-activedescendant={courtOpen && courtOptions[courtActive] ? `court-opt-${courtActive}` : undefined}
                    placeholder="พิมพ์ชื่อศาลหรือเลือก…"
                    value={court}
                    onChange={(e) => {
                      setCourt(e.target.value)
                      setCourtOpen(true)
                    }}
                    onFocus={() => setCourtOpen(true)}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowDown') {
                        e.preventDefault()
                        setCourtOpen(true)
                        setCourtActive((i) => Math.min(i + 1, Math.max(0, courtOptions.length - 1)))
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault()
                        setCourtOpen(true)
                        setCourtActive((i) => Math.max(i - 1, 0))
                      } else if (e.key === 'Enter' && courtOpen && courtOptions[courtActive]) {
                        e.preventDefault()
                        setCourt(courtOptions[courtActive])
                        setCourtOpen(false)
                      } else if (e.key === 'Escape' && courtOpen) {
                        e.preventDefault()
                        e.stopPropagation()
                        setCourtOpen(false)
                      }
                    }}
                  />
                  {courtOpen && courtOptions.length > 0 && (
                    <div
                      id="court-listbox"
                      role="listbox"
                      className="absolute inset-x-0 top-full z-10 mt-1 max-h-56 overflow-y-auto rounded-[14px] border border-line bg-white py-1 shadow-xl"
                    >
                      {courtOptions.map((c, i) => (
                        <button
                          key={c}
                          id={`court-opt-${i}`}
                          type="button"
                          role="option"
                          aria-selected={i === courtActive}
                          className={`flex min-h-[44px] w-full items-center px-4 text-left text-[15px] active:bg-iosBg ${
                            i === courtActive ? 'bg-iosBg' : ''
                          }`}
                          onMouseEnter={() => setCourtActive(i)}
                          onClick={() => {
                            setCourt(c)
                            setCourtOpen(false)
                          }}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="mt-1 text-[11px] text-muted">
                  มีรายชื่อศาล {COURTS.length} แห่ง หรือพิมพ์เพิ่มเองได้
                  {courtOpen && (
                    <button type="button" onClick={() => setCourtOpen(false)} className="ml-2 font-semibold text-iosBlue">
                      ปิดรายการ
                    </button>
                  )}
                </div>
                <div className="mt-2.5">
                  <FieldLabel htmlFor="appt-room">ห้อง / บัลลังก์</FieldLabel>
                  <input
                    id="appt-room"
                    className="ios-input"
                    placeholder="เช่น ห้อง 3"
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                  />
                </div>
              </div>

              {/* 2. วันที่ */}
              <div>
                <FieldLabel>วันที่ (พ.ศ.)</FieldLabel>
                <ThaiDateField value={day} onChange={setDay} />
              </div>

              {/* 3. เวลา */}
              <div>
                <FieldLabel>เวลา</FieldLabel>
                <div className="grid grid-cols-2 gap-2">
                  <input className="ios-input" type="time" value={start} onChange={(e) => setStart(e.target.value)} aria-label="เวลาเริ่ม" />
                  <input className="ios-input" type="time" value={end} onChange={(e) => setEnd(e.target.value)} aria-label="เวลาจบ" />
                </div>
                {invalidRange ? (
                  <div role="alert" className="mt-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-iosRed">
                    <Icon name="alertCircle" size={13} />
                    เวลาจบต้องหลังเวลาเริ่ม
                  </div>
                ) : (
                  <div className="mt-1.5 flex items-center gap-1.5 text-[12px] text-muted">
                    <Icon name="clock" size={13} />
                    {thaiTimeWords(start)} – {thaiTimeWords(end)}
                  </div>
                )}
              </div>

              {/* 4. หมายเลขคดี */}
              <div>
                <FieldLabel htmlFor="appt-case">หมายเลขคดี</FieldLabel>
                <input
                  id="appt-case"
                  className="ios-input"
                  placeholder="เช่น อ.123/2569 (เว้นว่างได้)"
                  value={caseNo}
                  onChange={(e) => setCaseNo(e.target.value)}
                />
              </div>

              {/* 5. ชื่อโจทก์ - จำเลย (+ ผู้ร้อง / ผู้คัดค้าน) */}
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-muted">ชื่อโจทก์ - จำเลย *</span>
                  <span className="text-[11px] text-muted">เพิ่มได้มากกว่า 1 คน</span>
                </div>
                <div className="flex flex-col gap-3 rounded-[14px] border border-line bg-white p-3">
                  <PartyListEditor
                    id="appt-plaintiffs"
                    label="โจทก์"
                    names={plaintiffs}
                    onChange={setPlaintiffs}
                    placeholder="พิมพ์ชื่อโจทก์ แล้วกดเพิ่ม"
                    tone="blue"
                  />
                  <PartyListEditor
                    id="appt-defendants"
                    label="จำเลย"
                    names={defendants}
                    onChange={setDefendants}
                    placeholder="พิมพ์ชื่อจำเลย แล้วกดเพิ่ม"
                    tone="orange"
                  />

                  <div className="border-t border-line pt-2">
                    <button
                      type="button"
                      aria-expanded={extraPartiesOpen}
                      onClick={() => setExtraPartiesOpen((v) => !v)}
                      className="flex min-h-[44px] w-full items-center justify-between gap-2 text-left text-[13px] font-semibold text-iosBlue"
                    >
                      <span>
                        ผู้ร้อง / ผู้คัดค้าน {extraPartyCount > 0 ? `(${extraPartyCount})` : '(ถ้ามี)'}
                      </span>
                      <Icon
                        name="chevronDown"
                        size={17}
                        className={`shrink-0 transition-transform ${extraPartiesOpen ? 'rotate-180' : ''}`}
                      />
                    </button>
                    {extraPartiesOpen && (
                      <div className="mt-1 flex flex-col gap-3">
                        <PartyListEditor
                          id="appt-petitioners"
                          label="ผู้ร้อง"
                          names={petitioners}
                          onChange={setPetitioners}
                          placeholder="พิมพ์ชื่อผู้ร้อง แล้วกดเพิ่ม"
                          tone="purple"
                        />
                        <PartyListEditor
                          id="appt-objectors"
                          label="ผู้คัดค้าน"
                          names={objectors}
                          onChange={setObjectors}
                          placeholder="พิมพ์ชื่อผู้คัดค้าน แล้วกดเพิ่ม"
                          tone="brown"
                        />
                      </div>
                    )}
                  </div>
                </div>
                {!hasParty && (
                  <div className="mt-1.5 text-[12px] text-iosOrange">
                    กรอกชื่อโจทก์หรือจำเลยอย่างน้อย 1 คน (พิมพ์แล้วกดปุ่มเพิ่ม)
                  </div>
                )}

                <div className="mt-3">
                  <FieldLabel>ฝ่ายของเรา</FieldLabel>
                  <div className="grid grid-cols-2 gap-2" role="group" aria-label="ฝ่ายของเรา">
                    <button
                      type="button"
                      aria-pressed={side === 'plaintiff'}
                      onClick={() => setSide(side === 'plaintiff' ? '' : 'plaintiff')}
                      className={`ios-btn text-[15px] ${
                        side === 'plaintiff' ? 'bg-iosBlue text-white' : 'border border-line bg-[#F8F6F1] text-ink'
                      }`}
                    >
                      <Icon name="scale" size={17} />
                      โจทก์
                    </button>
                    <button
                      type="button"
                      aria-pressed={side === 'defendant'}
                      onClick={() => setSide(side === 'defendant' ? '' : 'defendant')}
                      className={`ios-btn text-[15px] ${
                        side === 'defendant' ? 'bg-iosBlue text-white' : 'border border-line bg-[#F8F6F1] text-ink'
                      }`}
                    >
                      <Icon name="shield" size={17} />
                      จำเลย
                    </button>
                  </div>
                </div>
              </div>

              {/* 6. นัดอะไร */}
              <div>
                <FieldLabel htmlFor="appt-hearing">นัดอะไร</FieldLabel>
                <input
                  id="appt-hearing"
                  className="ios-input"
                  placeholder="เช่น นัดสืบพยาน / นัดฟังคำพิพากษา"
                  value={hearingType}
                  onChange={(e) => setHearingType(e.target.value)}
                />
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {hearingOptions.map((h) => (
                    <button
                      key={h}
                      type="button"
                      aria-pressed={hearingType === h}
                      onClick={() => setHearingType(h)}
                      className={`min-h-[44px] rounded-full px-3 text-[12px] font-semibold transition-colors ${
                        hearingType === h
                          ? 'bg-iosBlue text-white'
                          : 'border border-line bg-[#F8F6F1] text-ink'
                      }`}
                    >
                      {h}
                    </button>
                  ))}
                </div>
              </div>

              {/* 7. Note */}
              <div>
                <FieldLabel htmlFor="appt-note">Note</FieldLabel>
                <textarea
                  id="appt-note"
                  className="ios-input min-h-[88px]"
                  placeholder="รายละเอียดเพิ่มเติม…"
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>

              {!initial && selectedCase ? (
                <div className="rounded-[14px] border border-[#CFE0F2] bg-[#EAF1F8] p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-iosBlue">คดีที่เลือกจากฐานข้อมูล</div>
                      <div className="truncate text-[14px] font-bold">
                        {formatCaseNumber(selectedCase)} · {caseClientName(selectedCase)}
                      </div>
                      <div className="truncate text-[12px] text-muted">{selectedCase.court}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep('choose')}
                      className="min-h-[44px] shrink-0 rounded-full border border-iosBlue/30 bg-white px-3 text-[12px] font-semibold text-iosBlue"
                    >
                      เปลี่ยนคดี
                    </button>
                  </div>
                  <div className="mt-2 border-t border-[#CFE0F2] pt-2 text-[12px] text-muted">
                    เติมศาล เลขคดี และชื่อโจทก์–จำเลยจากคดีให้แล้ว — แก้ไขหรือเพิ่มรายชื่อได้ตามต้องการ
                  </div>
                </div>
              ) : !initial && manualEntry ? (
                <div className="flex items-center justify-between gap-2 rounded-[14px] border border-line bg-[#F8F6F1] p-3">
                  <div className="flex min-w-0 items-center gap-2 text-[13px] text-muted">
                    <Icon name="edit" size={15} className="shrink-0" />
                    <span className="truncate">พิมพ์ข้อมูลนัดเอง (ไม่ได้เชื่อมคดี)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep('choose')}
                    className="min-h-[44px] shrink-0 rounded-full border border-line bg-white px-3 text-[12px] font-semibold text-iosBlue"
                  >
                    เลือกจากคดี
                  </button>
                </div>
              ) : null}

              {initial && cases.length > 0 && (
                <div>
                  <FieldLabel htmlFor="appt-link-case">เชื่อมกับคดี (ไม่บังคับ)</FieldLabel>
                  <select
                    id="appt-link-case"
                    className="ios-input"
                    value=""
                    onChange={(e) => {
                      const c = cases.find((x) => x.id === e.target.value)
                      if (!c) return
                      setPlaintiffs(cleanNames([c.plaintiff_name]))
                      setDefendants(cleanNames([c.defendant_name]))
                      setCourt(c.court)
                      setCaseNo(formatCaseNumber(c))
                    }}
                  >
                    <option value="">— เลือกคดีเพื่อเติมข้อมูลอัตโนมัติ —</option>
                    {cases.map((c) => (
                      <option key={c.id} value={c.id}>
                        {formatCaseNumber(c)} · {caseClientName(c)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* งานของทนาย (ภายในสำนักงาน) */}
              <div className="rounded-[14px] border border-line bg-[#F8F6F1] p-3">
                <FieldLabel>งานของทนาย *</FieldLabel>
                <div className="flex flex-wrap gap-2">
                  {staff.map((s) => (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={owner === s}
                      onClick={() => setOwner(s)}
                      className={`min-h-[44px] rounded-full px-4 text-[14px] font-semibold transition-colors ${
                        owner === s ? 'bg-ink text-white' : 'border border-line bg-white text-ink'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                {!owner && (
                  <div className="mt-1.5 text-[12px] text-iosOrange">เลือกทนายผู้รับผิดชอบก่อนบันทึก</div>
                )}
                <div className="mt-2 flex gap-2">
                  <input
                    className="ios-input"
                    placeholder="เพิ่มชื่อทนาย…"
                    value={newLawyer}
                    onChange={(e) => setNewLawyer(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.preventDefault()
                    }}
                  />
                  <button
                    type="button"
                    className="ios-btn shrink-0 border border-line bg-white px-4 font-bold text-iosBlue"
                    onClick={() => {
                      if (!newLawyer.trim()) return
                      onAddStaff(newLawyer.trim())
                      setOwner(newLawyer.trim())
                      setNewLawyer('')
                    }}
                  >
                    <Icon name="plus" size={17} />
                    เพิ่ม
                  </button>
                </div>
              </div>
            </div>

            <div className="border-t border-line bg-white px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
              {clash && firstClash && (
                <div role="alert" className="mb-2.5 rounded-xl border border-[#EBD7B4] bg-[#FBF4E8] p-2.5 text-[13px]">
                  <div className="flex items-start gap-2 font-semibold text-iosOrange">
                    <Icon name="alertTriangle" size={16} className="mt-0.5 shrink-0" />
                    <span>
                      ชนกับ {firstClash.hearing_type || firstClash.client_name} เวลา {thaiTimeLabel(firstClash.start_time)}–{thaiTimeLabel(firstClash.end_time)}
                      {conflicts.length > 1 ? ` และอีก ${conflicts.length - 1} นัด` : ''}
                    </span>
                  </div>
                  <label className="mt-2 flex min-h-[44px] cursor-pointer items-center gap-2 pl-6 text-[13px] font-medium text-ink">
                    <input
                      type="checkbox"
                      checked={clashAck}
                      onChange={(e) => setClashAck(e.target.checked)}
                      className="h-4 w-4 accent-[#14559A]"
                    />
                    ยืนยันบันทึกแม้เวลาซ้อนกัน
                  </label>
                </div>
              )}
              <button
                type="submit"
                disabled={!canSave}
                className="ios-btn w-full min-h-[52px] bg-ink text-[16px] font-bold text-white"
              >
                {saving ? 'กำลังบันทึก…' : initial ? 'บันทึกการแก้ไข' : 'บันทึกนัดหมาย'}
              </button>
            </div>
          </form>
        )}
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
