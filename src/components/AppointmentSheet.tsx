import { useEffect, useMemo, useState } from 'react'
import { COURTS, DEFAULT_STAFF } from '../data/courts'
import type { Appointment, NewAppointment } from '../types'

interface Props {
  open: boolean
  date: string
  courtsInUse: string[]
  ownersInUse: string[]
  dayItems: Appointment[]
  onClose: () => void
  onSave: (d: NewAppointment) => Promise<void>
}

function overlap(aS: string, aE: string, bS: string, bE: string): boolean {
  return aS < bE && bS < aE
}

export default function AppointmentSheet({ open, date, courtsInUse, ownersInUse, dayItems, onClose, onSave }: Props) {
  const [client, setClient] = useState('')
  const [phone, setPhone] = useState('')
  const [day, setDay] = useState(date)
  const [start, setStart] = useState('09:00')
  const [end, setEnd] = useState('10:00')
  const [owner, setOwner] = useState(ownersInUse[0] ?? DEFAULT_STAFF[0])
  const [court, setCourt] = useState('')
  const [courtOpen, setCourtOpen] = useState(false)
  const [room, setRoom] = useState('')
  const [caseNo, setCaseNo] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) setDay(date)
  }, [open, date])

  const courtOptions = useMemo(() => {
    const q = court.trim()
    const all = [...new Set([...courtsInUse, ...COURTS])]
    if (!q) return all.slice(0, 6)
    return all.filter((c) => c.includes(q)).slice(0, 6)
  }, [court, courtsInUse])

  const ownerOptions = useMemo(
    () => [...new Set([...ownersInUse, ...DEFAULT_STAFF])],
    [ownersInUse],
  )

  if (!open) return null

  const clash = dayItems.some(
    (x) => x.status !== 'cancelled' && overlap(start, end, x.start_time, x.end_time),
  )

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!client.trim() || !court.trim() || saving) return
    setSaving(true)
    await onSave({
      client_name: client.trim(),
      phone: phone.trim() || undefined,
      date: day,
      start_time: start,
      end_time: end,
      owner: owner.trim() || 'ไม่ระบุ',
      court: court.trim(),
      room: room.trim() || undefined,
      case_no: caseNo.trim() || undefined,
      note: note.trim() || undefined,
      status: 'confirmed',
    })
    setSaving(false)
    setClient('')
    setPhone('')
    setCourt('')
    setRoom('')
    setCaseNo('')
    setNote('')
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 mx-auto max-w-md rounded-t-3xl bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl">
        <div className="mx-auto mb-2 h-1.5 w-12 rounded-full bg-gray-300" />
        <div className="mb-2 text-[17px] font-bold">นัดใหม่</div>
        <form onSubmit={submit} className="flex flex-col gap-2">
          <input className="ios-input" placeholder="ชื่อลูกความ *" value={client} onChange={(e) => setClient(e.target.value)} autoFocus />
          <div className="grid grid-cols-2 gap-2">
            <input className="ios-input" placeholder="เบอร์โทร" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <select className="ios-input" value={owner} onChange={(e) => setOwner(e.target.value)} aria-label="งานของใคร">
              {ownerOptions.map((o) => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
          </div>
          <input
            className="ios-input"
            placeholder="งานของใคร (พิมพ์เพิ่มได้)"
            value={owner}
            onChange={(e) => setOwner(e.target.value)}
            list="owner-list"
          />
          <datalist id="owner-list">
            {ownerOptions.map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
          <div className="grid grid-cols-3 gap-2">
            <input className="ios-input" type="date" value={day} onChange={(e) => setDay(e.target.value)} aria-label="วันที่" />
            <input className="ios-input" type="time" value={start} onChange={(e) => setStart(e.target.value)} aria-label="เริ่ม" />
            <input className="ios-input" type="time" value={end} onChange={(e) => setEnd(e.target.value)} aria-label="จบ" />
          </div>
          <div className="relative">
            <input
              className="ios-input"
              placeholder="ศาล / สถานที่ * (พิมพ์หรือเลือก)"
              value={court}
              onChange={(e) => {
                setCourt(e.target.value)
                setCourtOpen(true)
              }}
              onFocus={() => setCourtOpen(true)}
            />
            {courtOpen && courtOptions.length > 0 && (
              <div className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-xl border bg-white shadow-lg">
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
          <input className="ios-input" placeholder="โน้ต" value={note} onChange={(e) => setNote(e.target.value)} />
          {clash && <div className="text-[14px] font-semibold text-iosOrange">⚠️ เวลาชนกับนัดอื่นในวันเดียวกัน</div>}
          <button type="submit" disabled={saving || !client.trim() || !court.trim()} className="ios-btn bg-black text-white disabled:opacity-40">
            {saving ? 'กำลังบันทึก…' : 'บันทึก (Enter)'}
          </button>
        </form>
      </div>
    </div>
  )
}
