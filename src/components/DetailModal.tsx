import { SIDE_LABEL, type Appointment } from '../types'
import { thaiFullDate, thaiTimeLabel, thaiTimeWords } from '../lib/thai'
import { COURT_INFO } from '../data/courts'
import { appleMapsLink, downloadICS, encodeShare, gcalLink, iframeSnippet, shareAppointment, shareUrl } from '../lib/share'

/** กดนัดแล้วดูรายละเอียดแบบเต็ม */
export default function DetailModal({
  item,
  onClose,
  onToggle,
  onEdit,
  onAskDelete,
}: {
  item: Appointment | null
  onClose: () => void
  onToggle: (id: string) => void
  onEdit: (a: Appointment) => void
  onAskDelete: (a: Appointment) => void
}) {
  if (!item) return null
  const a = item
  const info = COURT_INFO[a.court]
  const mapsQuery = info?.address ? `${a.court} ${info.address}` : a.court
  const courtTel = info?.tel ? info.tel.split(/[ ,]/)[0].replace(/[^0-9]/g, '') : ''
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 mx-auto max-h-[92dvh] max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl">
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-gray-300" />
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[22px] font-extrabold">{a.client_name}</div>
            <div className="mt-1 flex flex-wrap gap-1.5 text-[13px] font-semibold">
              {a.side ? (
                <span className={`rounded-full px-2.5 py-1 ${a.side === 'plaintiff' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'}`}>
                  ฝ่าย{SIDE_LABEL[a.side]}
                </span>
              ) : null}
              <span className="rounded-full bg-iosBg px-2.5 py-1">งาน: {a.owner}</span>
              <span className="rounded-full bg-iosBg px-2.5 py-1">
                {a.status === 'done' ? 'เสร็จแล้ว' : a.status === 'cancelled' ? 'ยกเลิก' : 'ยืนยันแล้ว'}
              </span>
            </div>
          </div>
          <button onClick={onClose} className="rounded-full bg-iosBg px-3 py-2 text-gray-500" aria-label="ปิด">
            ✕
          </button>
        </div>

        <dl className="mt-4 flex flex-col gap-3 text-[16px]">
          <div>
            <dt className="text-[13px] font-semibold text-gray-500">📅 วันนัด</dt>
            <dd className="font-semibold">{thaiFullDate(a.date)}</dd>
          </div>
          <div>
            <dt className="text-[13px] font-semibold text-gray-500">⏰ เวลา</dt>
            <dd className="font-semibold">
              {thaiTimeLabel(a.start_time)} – {thaiTimeLabel(a.end_time)}
            </dd>
            <dd className="text-[14px] text-gray-500">
              {thaiTimeWords(a.start_time)} ถึง {thaiTimeWords(a.end_time)}
            </dd>
          </div>
          <div>
            <dt className="text-[13px] font-semibold text-gray-500">⚖️ สถานที่</dt>
            <dd className="font-semibold">
              {a.court}
              {a.room ? ` ${a.room}` : ''}
            </dd>
            {info?.address ? (
              <dd className="mt-1 text-[14px] text-gray-600">{info.address}</dd>
            ) : null}
            {info?.tel ? (
              <dd className="mt-1">
                <a href={`tel:${courtTel}`} className="font-semibold text-iosBlue">
                  📞 {info.tel}
                </a>
              </dd>
            ) : null}
          </div>
          {a.case_no ? (
            <div>
              <dt className="text-[13px] font-semibold text-gray-500">📁 เลขคดี</dt>
              <dd className="font-semibold">{a.case_no}</dd>
            </div>
          ) : null}
          {a.note ? (
            <div>
              <dt className="text-[13px] font-semibold text-gray-500">📝 โน้ต</dt>
              <dd className="whitespace-pre-wrap rounded-xl bg-iosBg p-3">{a.note}</dd>
            </div>
          ) : null}
        </dl>

        <div className="mt-4 grid grid-cols-4 gap-2 text-[14px] font-semibold">
          <a href={gcalLink(a)} target="_blank" rel="noreferrer" className="rounded-xl bg-iosBg py-3 text-center text-iosBlue">
            GCal
          </a>
          <button onClick={() => downloadICS(a)} className="rounded-xl bg-iosBg py-3 text-iosBlue">
            .ics
          </button>
          <button onClick={() => void shareAppointment(a)} className="rounded-xl bg-iosBg py-3 text-iosBlue">
            แชร์
          </button>
          <a href={appleMapsLink(mapsQuery)} target="_blank" rel="noreferrer" className="rounded-xl bg-iosBg py-3 text-center text-iosBlue">
            Maps
          </a>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button onClick={() => onEdit(a)} className="ios-btn bg-iosBg font-bold text-iosBlue">
            ✏️ แก้ไข
          </button>
          <button
            onClick={async () => {
              const url = shareUrl(encodeShare(a))
              await navigator.clipboard.writeText(`${url}\n\nโค้ดฝังเว็บ:\n${iframeSnippet(url)}`)
              alert('คัดลอกลิงก์ + โค้ดฝังเว็บแล้ว')
            }}
            className="ios-btn bg-iosBg font-bold text-iosBlue"
          >
            🔗 ลิงก์/ฝัง
          </button>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button onClick={() => { onToggle(a.id); onClose() }} className="ios-btn bg-black text-white">
            {a.status === 'done' ? '↩️ ยังไม่เสร็จ' : '✅ เสร็จแล้ว'}
          </button>
          <button onClick={() => onAskDelete(a)} className="ios-btn bg-red-50 text-iosRed">
            🗑️ ลบ
          </button>
        </div>
      </div>
    </div>
  )
}
