import type { ReactNode } from 'react'
import { SIDE_LABEL, type Appointment } from '../types'
import { thaiFullDate, thaiTimeLabel, thaiTimeWords } from '../lib/thai'
import { COURT_INFO } from '../data/courts'
import { appleMapsLink, downloadICS, encodeShare, gcalLink, iframeSnippet, shareAppointment, shareUrl } from '../lib/share'
import { extractPhone } from '../lib/phone'
import { useModal } from '../hooks/useModal'
import Icon from './Icon'

/** กดนัดแล้วดูรายละเอียดแบบเต็ม */
export default function DetailModal({
  item,
  onClose,
  onToggle,
  onEdit,
  onAskDelete,
  canEdit = true,
  onRequireLogin,
}: {
  item: Appointment | null
  onClose: () => void
  onToggle: (id: string) => void
  onEdit: (a: Appointment) => void
  onAskDelete: (a: Appointment) => void
  canEdit?: boolean
  onRequireLogin?: () => void
}) {
  const panelRef = useModal<HTMLDivElement>(!!item, onClose)
  if (!item) return null
  const a = item
  const info = COURT_INFO[a.court]
  const mapsQuery = info?.address ? `${a.court} ${info.address}` : a.court
  const courtTel = extractPhone(info?.tel)
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="รายละเอียดนัดหมาย">
      <div className="absolute inset-0 bg-black/35" onClick={onClose} />
      <div
        ref={panelRef}
        className="absolute inset-x-0 bottom-0 mx-auto max-h-[92dvh] max-w-md overflow-y-auto rounded-t-[24px] bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl"
      >
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-line" />
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[22px] font-extrabold leading-tight tracking-[-0.01em]">{a.client_name}</div>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-bold">
              {a.side ? (
                <span
                  className={`rounded-full px-2.5 py-1 ${
                    a.side === 'plaintiff'
                      ? 'bg-[#EAF1F8] text-iosBlue'
                      : 'bg-[#FBF1E3] text-iosOrange'
                  }`}
                >
                  ฝ่าย{SIDE_LABEL[a.side]}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1 rounded-full bg-iosBg px-2.5 py-1 text-muted">
                <Icon name="user" size={11} />
                {a.owner}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ${
                  a.status === 'done'
                    ? 'bg-emerald-50 text-emerald-700'
                    : a.status === 'cancelled'
                      ? 'bg-red-50 text-iosRed'
                      : a.status === 'pending'
                        ? 'bg-[#FBF4E8] text-iosOrange'
                        : 'bg-iosBg text-muted'
                }`}
              >
                {a.status === 'done'
                  ? 'เสร็จแล้ว'
                  : a.status === 'cancelled'
                    ? 'ยกเลิก'
                    : a.status === 'pending'
                      ? 'รอยืนยัน'
                      : 'ยืนยันแล้ว'}
              </span>
            </div>
          </div>
          <button onClick={onClose} className="icon-btn shrink-0" aria-label="ปิด" autoFocus>
            <Icon name="x" size={18} />
          </button>
        </div>

        <dl className="mt-4 flex flex-col divide-y divide-line">
          <DetailRow icon="calendar" label="วันนัด">
            <span className="font-semibold">{thaiFullDate(a.date)}</span>
          </DetailRow>
          <DetailRow icon="clock" label="เวลา">
            <span className="font-semibold tabular-nums">
              {thaiTimeLabel(a.start_time)} – {thaiTimeLabel(a.end_time)}
            </span>
            <div className="mt-0.5 text-[13px] text-muted">
              {thaiTimeWords(a.start_time)} ถึง {thaiTimeWords(a.end_time)}
            </div>
          </DetailRow>
          <DetailRow icon="mapPin" label="สถานที่">
            <span className="font-semibold">
              {a.court}
              {a.room ? ` ${a.room}` : ''}
            </span>
            {info?.address ? <div className="mt-1 text-[13px] leading-relaxed text-muted">{info.address}</div> : null}
            {info?.tel ? (
              courtTel ? (
                <a
                  href={`tel:${courtTel}`}
                  className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-semibold text-iosBlue"
                >
                  <Icon name="phone" size={15} />
                  {info.tel}
                </a>
              ) : (
                <div className="mt-1 flex items-center gap-1.5 text-[14px] text-muted">
                  <Icon name="phone" size={15} />
                  {info.tel}
                </div>
              )
            ) : null}
          </DetailRow>
          {a.case_no ? (
            <DetailRow icon="folder" label="เลขคดี">
              <span className="font-semibold tabular-nums">{a.case_no}</span>
            </DetailRow>
          ) : null}
          {a.note ? (
            <DetailRow icon="fileText" label="โน้ต">
              <div className="whitespace-pre-wrap rounded-xl bg-iosBg p-3 text-[14px] leading-relaxed">{a.note}</div>
            </DetailRow>
          ) : null}
        </dl>

        <div className="mt-4 grid grid-cols-4 gap-2">
          <ActionLink href={gcalLink(a)} icon="calendar" label="Google" />
          <ActionButton onClick={() => downloadICS(a)} icon="download" label="ปฏิทิน" />
          <ActionButton onClick={() => void shareAppointment(a)} icon="share" label="แชร์" />
          <ActionLink href={appleMapsLink(mapsQuery)} icon="navigation" label="แผนที่" />
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {canEdit && (
            <button onClick={() => onEdit(a)} className="ios-btn bg-iosBg font-bold text-iosBlue">
              <Icon name="edit" size={17} />
              แก้ไข
            </button>
          )}
          <button
            onClick={async () => {
              const url = shareUrl(encodeShare(a))
              await navigator.clipboard.writeText(`${url}\n\nโค้ดฝังเว็บ:\n${iframeSnippet(url)}`)
              alert('คัดลอกลิงก์ + โค้ดฝังเว็บแล้ว')
            }}
            className={`ios-btn bg-iosBg font-bold text-iosBlue ${canEdit ? '' : 'col-span-2'}`}
          >
            <Icon name="link" size={17} />
            ลิงก์แชร์
          </button>
        </div>
        {canEdit ? (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              onClick={() => {
                onToggle(a.id)
                onClose()
              }}
              className="ios-btn bg-ink font-bold text-white"
            >
              <Icon name={a.status === 'done' ? 'refresh' : 'check'} size={17} />
              {a.status === 'done' ? 'ยังไม่เสร็จ' : 'เสร็จแล้ว'}
            </button>
            <button onClick={() => onAskDelete(a)} className="ios-btn bg-red-50 font-bold text-iosRed">
              <Icon name="trash" size={17} />
              ลบ
            </button>
          </div>
        ) : (
          <div className="mt-2 flex flex-col items-center gap-2 rounded-[14px] border border-line bg-[#F8F6F1] p-3 text-center">
            <div className="flex items-center gap-1.5 text-[13px] text-muted">
              <Icon name="lock" size={14} />
              โหมดดูอย่างเดียว — แก้ไขหรือลบไม่ได้
            </div>
            {onRequireLogin && (
              <button onClick={onRequireLogin} className="ios-btn w-full bg-ink font-bold text-white">
                เข้าสู่ระบบเพื่อแก้ไข
              </button>
            )}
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

function ActionLink({ href, icon, label }: { href: string; icon: Parameters<typeof Icon>[0]['name']; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-[14px] border border-line bg-white text-[12px] font-semibold text-ink transition-colors active:bg-iosBg"
    >
      <Icon name={icon} size={18} />
      {label}
    </a>
  )
}

function ActionButton({
  onClick,
  icon,
  label,
}: {
  onClick: () => void
  icon: Parameters<typeof Icon>[0]['name']
  label: string
}) {
  return (
    <button
      onClick={onClick}
      className="flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-[14px] border border-line bg-white text-[12px] font-semibold text-ink transition-colors active:bg-iosBg"
    >
      <Icon name={icon} size={18} />
      {label}
    </button>
  )
}
