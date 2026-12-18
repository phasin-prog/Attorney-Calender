import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { COURTS } from '../data/courts'
import type { Appointment, LegalCase, NewAppointment, Side } from '../types'
import { thaiTimeLabel, thaiTimeWords } from '../lib/thai'
import { caseClientName, formatCaseNumber } from '../lib/cases'
import { useModal } from '../hooks/useModal'
import ThaiDateField from './ThaiDateField'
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
  prefill?: { client_name: string; court: string; case_no: string } | null
  onClose: () => void
  onSave: (d: NewAppointment) => Promise<void>
}

function overlap(aS: string, aE: string, bS: string, bE: string): boolean {
  return aS < bE && bS < aE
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
  prefill = null,
  onClose,
  onSave,
}: Props) {
  const [client, setClient] = useState('')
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
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [clashAck, setClashAck] = useState(false)
  const courtBoxRef = useRef<HTMLDivElement>(null)

  const dirty = initial
    ? client !== initial.client_name ||
      side !== initial.side ||
      day !== initial.date ||
      start !== initial.start_time ||
      end !== initial.end_time ||
      owner !== initial.owner ||
      court !== initial.court ||
      room !== (initial.room ?? '') ||
      caseNo !== (initial.case_no ?? '') ||
      note !== (initial.note ?? '')
    : Boolean(client.trim() || court.trim() || room.trim() || caseNo.trim() || note.trim() || side)

  const requestClose = () => {
    if (saving) return
    if (dirty && !window.confirm('ข้อมูลที่กรอกยังไม่ถูกบันทึก ต้องการปิดหรือไม่?')) return
    onClose()
  }
  const panelRef = useModal<HTMLDivElement>(open, requestClose)

  // reset ฟอร์มเฉพาะตอนเปิด/เปลี่ยนรายการที่แก้ — ห้ามผูกกับ staff ไม่งั้นเพิ่มทนายแล้วข้อมูลที่พิมพ์ไว้หาย
  useEffect(() => {
    if (!open) return
    if (initial) {
      setClient(initial.client_name)
      setSide(initial.side)
      setDay(initial.date)
      setStart(initial.start_time)
      setEnd(initial.end_time)
      setOwner(initial.owner)
      setCourt(initial.court)
      setRoom(initial.room ?? '')
      setCaseNo(initial.case_no ?? '')
      setNote(initial.note ?? '')
    } else {
      setDay(date)
      const remembered = loadLastOwner()
      setOwner(remembered && staff.includes(remembered) ? remembered : '')
      setSide('')
      if (prefill) {
        setClient(prefill.client_name)
        setCourt(prefill.court)
        setCaseNo(prefill.case_no)
        setRoom('')
        setNote('')
      } else {
        setClient('')
        setCourt('')
        setRoom('')
        setCaseNo('')
        setNote('')
      }
    }
    setNewLawyer('')
    setCourtOpen(false)
    setCourtActive(0)
    setClashAck(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial, date])

  const courtOptions = useMemo(() => {
    const q = court.trim()
    const all = [...new Set([...courtsInUse, ...COURTS])]
    if (!q) return all.slice(0, 8)
    return all.filter((c) => c.includes(q)).slice(0, 8)
  }, [court, courtsInUse])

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
    Boolean(client.trim() && court.trim() && owner.trim()) &&
    !saving &&
    !invalidRange &&
    (!clash || clashAck)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSave) return
    setSaving(true)
    await onSave({
      client_name: client.trim(),
      date: day,
      start_time: start,
      end_time: end,
      side,
      owner: owner.trim(),
      court: court.trim(),
      room: room.trim() || undefined,
      case_no: caseNo.trim() || undefined,
      note: note.trim() || undefined,
      status: 'confirmed',
    })
    saveLastOwner(owner.trim())
    setSaving(false)
    setClient('')
    setSide('')
    setCourt('')
    setRoom('')
    setCaseNo('')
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

        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-4 pb-3 pt-1">
            <div>
              <FieldLabel htmlFor="appt-client">ชื่อลูกความ *</FieldLabel>
              <input
                id="appt-client"
                className="ios-input"
                placeholder="เช่น นายสมชาย ใจดี"
                value={client}
                onChange={(e) => setClient(e.target.value)}
                autoFocus
              />
            </div>

            {cases.length > 0 && (
              <div>
                <FieldLabel htmlFor="appt-link-case">เชื่อมกับคดี (ไม่บังคับ)</FieldLabel>
                <select
                  id="appt-link-case"
                  className="ios-input"
                  value=""
                  onChange={(e) => {
                    const c = cases.find((x) => x.id === e.target.value)
                    if (!c) return
                    setClient(caseClientName(c))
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

            <div>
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

            <div>
              <FieldLabel>วัน เดือน ปี (พ.ศ.)</FieldLabel>
              <ThaiDateField value={day} onChange={setDay} />
            </div>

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

            <div>
              <FieldLabel>งานของทนาย *</FieldLabel>
              <div className="flex flex-wrap gap-2">
                {staff.map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={owner === s}
                    onClick={() => setOwner(s)}
                    className={`min-h-[44px] rounded-full px-4 text-[14px] font-semibold transition-colors ${
                      owner === s ? 'bg-ink text-white' : 'border border-line bg-[#F8F6F1] text-ink'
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
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <FieldLabel htmlFor="appt-room">ห้อง / บัลลังก์</FieldLabel>
                <input id="appt-room" className="ios-input" placeholder="เช่น ห้อง 3" value={room} onChange={(e) => setRoom(e.target.value)} />
              </div>
              <div>
                <FieldLabel htmlFor="appt-case">เลขคดี</FieldLabel>
                <input id="appt-case" className="ios-input" placeholder="เช่น อ.123/2569" value={caseNo} onChange={(e) => setCaseNo(e.target.value)} />
              </div>
            </div>
            <div>
              <FieldLabel htmlFor="appt-note">โน้ต</FieldLabel>
              <textarea
                id="appt-note"
                className="ios-input min-h-[88px]"
                placeholder="รายละเอียดเพิ่มเติม…"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </div>

          <div className="border-t border-line bg-white px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
            {clash && firstClash && (
              <div role="alert" className="mb-2.5 rounded-xl border border-[#EBD7B4] bg-[#FBF4E8] p-2.5 text-[13px]">
                <div className="flex items-start gap-2 font-semibold text-iosOrange">
                  <Icon name="alertTriangle" size={16} className="mt-0.5 shrink-0" />
                  <span>
                    ชนกับ {firstClash.client_name} เวลา {thaiTimeLabel(firstClash.start_time)}–{thaiTimeLabel(firstClash.end_time)}
                    {conflicts.length > 1 ? ` และอีก ${conflicts.length - 1} นัด` : ''}
                  </span>
                </div>
                <label className="mt-2 flex min-h-[36px] cursor-pointer items-center gap-2 pl-6 text-[13px] font-medium text-ink">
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
