import { useMemo } from 'react'
import { appleMapsLink, decodeShare, downloadICS, gcalLink } from '../lib/share'
import { COURT_INFO } from '../data/courts'
import { SIDE_LABEL, type Appointment } from '../types'
import { thaiFullDate, thaiTimeLabel, thaiTimeWords } from '../lib/thai'

/** หน้าเปิดจากลิงก์แชร์ #/v/xxxx — อ่านอย่างเดียว ไม่ต้อง login */
export default function SharedView({ code }: { code: string }) {
  const d = useMemo(() => decodeShare(code), [code])

  if (!d) {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-md items-center justify-center bg-iosBg p-6">
        <div className="ios-card p-6 text-center">
          <div className="text-[20px] font-extrabold">ลิงก์ไม่ถูกต้อง 😢</div>
          <div className="mt-1 text-gray-500">ขอให้ผู้ส่งคัดลอกลิงก์มาใหม่</div>
        </div>
      </div>
    )
  }

  const a: Appointment = {
    id: code,
    client_name: d.n,
    date: d.d,
    start_time: d.s,
    end_time: d.e,
    side: d.sd,
    owner: d.o,
    court: d.c,
    room: d.r || undefined,
    case_no: d.k || undefined,
    note: d.t || undefined,
    status: 'confirmed',
    created_at: '',
  }
  const info = COURT_INFO[d.c]
  const mapsQuery = info?.address ? `${d.c} ${info.address}` : d.c

  return (
    <div className="mx-auto min-h-dvh w-full max-w-md bg-iosBg px-3 py-6">
      <div className="ios-card p-5">
        <div className="text-[12px] font-semibold text-gray-500">📌 นัดหมายทนาย (แชร์มาให้ดู)</div>
        <div className="mt-1 text-[24px] font-extrabold">{d.n}</div>
        <div className="mt-1 flex flex-wrap gap-1.5 text-[12px] font-semibold">
          {d.sd ? (
            <span className={`rounded-full px-2.5 py-1 ${d.sd === 'plaintiff' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'}`}>
              ฝ่าย{SIDE_LABEL[d.sd]}
            </span>
          ) : null}
          <span className="rounded-full bg-iosBg px-2.5 py-1">งาน: {d.o}</span>
        </div>
        <dl className="mt-4 flex flex-col gap-3 text-[16px]">
          <div>
            <dt className="text-[12px] font-semibold text-gray-500">📅 วันนัด</dt>
            <dd className="font-semibold">{thaiFullDate(d.d)}</dd>
          </div>
          <div>
            <dt className="text-[12px] font-semibold text-gray-500">⏰ เวลา</dt>
            <dd className="font-semibold">
              {thaiTimeLabel(d.s)} – {thaiTimeLabel(d.e)}
            </dd>
            <dd className="text-[16px] text-gray-500">
              {thaiTimeWords(d.s)} ถึง {thaiTimeWords(d.e)}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] font-semibold text-gray-500">⚖️ สถานที่</dt>
            <dd className="font-semibold">
              {d.c}
              {d.r ? ` ${d.r}` : ''}
            </dd>
            {info?.address ? (
              <dd className="mt-1 text-[16px] text-gray-600">{info.address}</dd>
            ) : null}
          </div>
          {d.k ? (
            <div>
              <dt className="text-[12px] font-semibold text-gray-500">📁 เลขคดี</dt>
              <dd className="font-semibold">{d.k}</dd>
            </div>
          ) : null}
          {d.t ? (
            <div>
              <dt className="text-[12px] font-semibold text-gray-500">📝 โน้ต</dt>
              <dd className="whitespace-pre-wrap rounded-xl bg-iosBg p-3">{d.t}</dd>
            </div>
          ) : null}
        </dl>
        <div className="mt-4 grid grid-cols-3 gap-2 text-[16px] font-semibold">
          <a href={gcalLink(a)} target="_blank" rel="noreferrer" className="rounded-xl bg-iosBg py-3 text-center text-iosBlue">
            GCal
          </a>
          <button onClick={() => downloadICS(a)} className="rounded-xl bg-iosBg py-3 text-iosBlue">
            .ics
          </button>
          <a href={appleMapsLink(mapsQuery)} target="_blank" rel="noreferrer" className="rounded-xl bg-iosBg py-3 text-center text-iosBlue">
            Maps
          </a>
        </div>
        <button
          onClick={() => {
            location.hash = ''
            location.reload()
          }}
          className="ios-btn mt-3 w-full bg-black text-white"
        >
          เปิดแอปนัดหมายทนาย
        </button>
      </div>
    </div>
  )
}
