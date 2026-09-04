import { useEffect, useMemo, useState } from 'react'
import { COURTS } from '../data/courts'
import type { Appointment, NewAppointment, Side } from '../types'
import { thaiTimeWords } from '../lib/thai'
import ThaiDateField from './ThaiDateField'

interface Props {
  open: boolean
  date: string
  initial: Appointment | null
  staff: string[]
  onAddStaff: (name: string) => void
  courtsInUse: string[]
  dayItems: Appointment[]
  onClose: () => void
  onSave: (d: NewAppointment) => Promise<void>
}

function overlap(aS: string, aE: string, bS: string, bE: string): boolean {
  return aS < bE && bS < aE
}

export default function AppointmentSheet({ open, date, initial, staff, onAddStaff, courtsInUse, dayItems, onClose, onSave }: Props) {
  const [client, setClient] = useState('')
  const [side, setSide] = useState<Side>('')
  const [day, setDay] = useState(date)
  const [start, setStart] = useState('09:00')
  const [end, setEnd] = useState('10:00')
  const [owner, setOwner] = useState('')
  const [newLawyer, setNewLawyer] = useState('')
  const [court, setCourt] = useState('')
  const [courtOpen, setCourtOpen] = useState(false)
  const [room, setRoom] = useState('')
  const [caseNo, setCaseNo] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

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
      setOwner((o) => o || staff[0] || '')
      setClient('')
      setSide('')
      setCourt('')
      setRoom('')
      setCaseNo('')
      setNote('')
    }
  }, [open, initial, date, staff])

  const courtOptions = useMemo(() => {
    const q = court.trim()
    const all = [...new Set([...courtsInUse, ...COURTS])]
    if (!q) return all.slice(0, 8)
    return all.filter((c) => c.includes(q)).slice(0, 8)
  }, [court, courtsInUse])

  if (!open) return null

  const clash = dayItems.some(
    (x) => x.id !== initial?.id && x.status !== 'cancelled' && overlap(start, end, x.start_time, x.end_time),
  )

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!client.trim() || !court.trim() || !owner.trim() || saving) return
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
    setSaving(false)
    setClient('')
    setSide('')
    setCourt('')
    setRoom('')
    setCaseNo('')
    setNote('')
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 mx-auto max-h-[92dvh] max-w-md overflow-y-auto rounded-t-3xl bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl">
        <div className="mx-auto mb-2 h-1.5 w-12 rounded-full bg-gray-300" />
        <div className="mb-2 text-[17px] font-bold">{initial ? '✏️ แก้ไขนัด' : 'นัดใหม่'}</div>
        <form onSubmit={submit} className="flex flex-col gap-2">
          <input className="ios-input" placeholder="ชื่อลูกความ *" value={client} onChange={(e) => setClient(e.target.value)} autoFocus />

          <div className="grid grid-cols-2 gap-2" role="group" aria-label="ฝ่ายของเรา">
            <button
              type="button"
              onClick={() => setSide(side === 'plaintiff' ? '' : 'plaintiff')}
              className={`ios-btn ${side === 'plaintiff' ? 'bg-iosBlue text-white' : 'bg-iosBg text-gray-700'}`}
            >
              ⚖️ โจทก์
            </button>
            <button
              type="button"
              onClick={() => setSide(side === 'defendant' ? '' : 'defendant')}
              className={`ios-btn ${side === 'defendant' ? 'bg-iosBlue text-white' : 'bg-iosBg text-gray-700'}`}
            >
              🛡️ จำเลย
            </button>
          </div>

          <div>
            <div className="mb-1 text-[12px] font-semibold text-gray-500">วัน เดือน ปี (พ.ศ.)</div>
            <ThaiDateField value={day} onChange={setDay} />
          </div>

          <div>
            <div className="mb-1 text-[12px] font-semibold text-gray-500">เวลา</div>
            <div className="grid grid-cols-2 gap-2">
              <input className="ios-input" type="time" value={start} onChange={(e) => setStart(e.target.value)} aria-label="เริ่ม" />
              <input className="ios-input" type="time" value={end} onChange={(e) => setEnd(e.target.value)} aria-label="จบ" />
            </div>
            <div className="mt-1 text-[12px] text-gray-500">
              {thaiTimeWords(start)} – {thaiTimeWords(end)}
            </div>
          </div>

          <div>
            <div className="mb-1 text-[12px] font-semibold text-gray-500">งานของทนาย *</div>
            <div className="flex flex-wrap gap-2">
              {staff.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setOwner(s)}
                  className={`rounded-full px-4 py-2 text-[15px] font-semibold ${owner === s ? 'bg-black text-white' : 'bg-iosBg text-gray-700'}`}
                >
                  {s}
                </button>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                className="ios-input"
                placeholder="เพิ่มชื่อทนาย…"
                value={newLawyer}
                onChange={(e) => setNewLawyer(e.target.value)}
              />
              <button
                type="button"
                className="ios-btn shrink-0 bg-iosBg px-4 font-bold text-iosBlue"
                onClick={() => {
                  if (!newLawyer.trim()) return
                  onAddStaff(newLawyer.trim())
                  setOwner(newLawyer.trim())
                  setNewLawyer('')
                }}
              >
                + เพิ่ม
              </button>
            </div>
          </div>

          <div className="relative">
            <div className="mb-1 text-[12px] font-semibold text-gray-500">ศาล / สถานที่ * ({COURTS.length} แห่ง + พิมพ์เพิ่มได้)</div>
            <input
              className="ios-input"
              placeholder="พิมพ์ชื่อศาลหรือเลือก…"
              value={court}
              onChange={(e) => {
                setCourt(e.target.value)
                setCourtOpen(true)
              }}
              onFocus={() => setCourtOpen(true)}
            />
            {courtOpen && courtOptions.length > 0 && (
              <div className="absolute inset-x-0 top-full z-10 mt-1 max-h-56 overflow-y-auto rounded-xl border bg-white shadow-lg">
                {courtOptions.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className="block w-full px-4 py-3 text-left text-[16px] active:bg-iosBg"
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

          <div className="grid grid-cols-2 gap-2">
            <input className="ios-input" placeholder="ห้อง / บัลลังก์" value={room} onChange={(e) => setRoom(e.target.value)} />
            <input className="ios-input" placeholder="เลขคดี" value={caseNo} onChange={(e) => setCaseNo(e.target.value)} />
          </div>
          <textarea
            className="ios-input min-h-[96px] py-3"
            placeholder="โน้ตรายละเอียด…"
            rows={4}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          {clash && <div className="text-[14px] font-semibold text-iosOrange">⚠️ เวลาชนกับนัดอื่นในวันเดียวกัน</div>}
          <button type="submit" disabled={saving || !client.trim() || !court.trim() || !owner.trim()} className="ios-btn bg-black text-white disabled:opacity-40">
            {saving ? 'กำลังบันทึก…' : 'บันทึก (Enter)'}
          </button>
        </form>
      </div>
    </div>
  )
}
