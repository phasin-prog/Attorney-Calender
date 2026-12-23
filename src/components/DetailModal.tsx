import { useEffect, useRef, useState, type ReactNode } from 'react'
import { SIDE_LABEL, type Appointment } from '../types'
import { thaiFullDate, thaiTimeRange, thaiTimeWords } from '../lib/thai'
import { COURT_INFO } from '../data/courts'
import { appleMapsLink, downloadICS, encodeShare, gcalLink, iframeSnippet, shareAppointment, shareUrl } from '../lib/share'
import { extractPhone } from '../lib/phone'
import { useModal } from '../hooks/useModal'
import { appointmentTitle } from '../lib/appointments'
import Icon from './Icon'
import PartyLines from './PartyLines'

/** กดนัดแล้วดูรายละเอียดแบบเต็ม — เรียง ศาล → วันที่ → เวลา → เลขคดี → คู่ความ → นัดอะไร → Note */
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
  const [copied, setCopied] = useState(false)
  const copyTimer = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current)
    },
    [],
  )

  if (!item) return null
  const a = item
  const info = COURT_INFO[a.court]
  const mapsQuery = info?.address ? `${a.court} ${info.address}` : a.court
  const courtTel = extractPhone(info?.tel)
  const hearing = a.hearing_type?.trim()

  const copyShareLink = async () => {
    const url = shareUrl(encodeShare(a))
    const text = `${url}\n\nโค้ดฝังเว็บ:\n${iframeSnippet(url)}`
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current)
      copyTimer.current = window.setTimeout(() => setCopied(false), 2500)
    } catch {
      window.prompt('คัดลอกลิงก์แชร์:', text)
    }
  }

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="รายละเอียดนัดหมาย">
      <div className="absolute inset-0 bg-black/35" onClick={onClose} />
      <div
        ref={panelRef}
        className="absolute inset-x-0 bottom-0 mx-auto max-h-[92dvh] max-w-md overflow-y-auto rounded-t-[24px] bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 shadow-xl"
      >
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-line" />

        {/* Header: นัดอะไร เป็นหัวเรื่อง + meta ภายใน */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold tracking-[0.04em] text-iosBlue">รายละเอียดนัดหมาย</div>
            <h2 className="mt-1 text-[20px] font-extrabold leading-[1.3] tracking-[-0.01em] text-ink">
              {appointmentTitle(a)}
            </h2>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[11.5px] font-semibold text-muted">
              <span className="inline-flex items-center gap-1">
                <Icon name="user" size={12} />
                {a.owner}
              </span>
              {a.side ? (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    a.side === 'plaintiff'
                      ? 'bg-[#EAF1F8] text-iosBlue'
                      : 'bg-[#FBF1E3] text-iosOrange'
                  }`}
                >
                  ฝ่าย{SIDE_LABEL[a.side]}
                </span>
              ) : null}
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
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
          <button type="button" onClick={onClose} className="icon-btn shrink-0" aria-label="ปิด" autoFocus>
            <Icon name="x" size={18} />
          </button>
        </div>

        {/* 1. ศาล / สถานที่ */}
        <section className="mt-5 rounded-[16px] border border-line bg-[#F8F6F1] p-4">
          <SectionLabel icon="mapPin">ศาล / สถานที่</SectionLabel>
          <div className="mt-1.5 text-[16px] font-bold leading-snug text-ink">
            {a.court}
            {a.room ? <span className="font-semibold text-muted"> · {a.room}</span> : null}
          </div>
          {info?.address ? (
            <div className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{info.address}</div>
          ) : null}
          {info?.tel ? (
            courtTel ? (
              <a
                href={`tel:${courtTel}`}
                className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 text-[13.5px] font-semibold text-iosBlue"
              >
                <Icon name="phone" size={14} />
                {info.tel}
              </a>
            ) : (
              <div className="mt-1.5 flex items-center gap-1.5 text-[13.5px] text-muted">
                <Icon name="phone" size={14} />
                {info.tel}
              </div>
            )
          ) : null}
        </section>

        {/* 2. วันที่ 3. เวลา */}
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <InfoTile icon="calendar" label="วันที่">
            <div className="text-[14px] font-bold leading-snug text-ink">{thaiFullDate(a.date)}</div>
          </InfoTile>
          <InfoTile icon="clock" label="เวลา">
            <div className="text-[14px] font-bold leading-snug tabular-nums text-ink">
              {thaiTimeRange(a.start_time, a.end_time)}
            </div>
            <div className="mt-1 text-[11.5px] leading-relaxed text-muted">
              {thaiTimeWords(a.start_time)} ถึง {thaiTimeWords(a.end_time)}
            </div>
          </InfoTile>
        </div>

        {/* 4. หมายเลขคดี */}
        <div className="mt-3 flex items-center justify-between gap-3 rounded-[14px] border border-line bg-white px-3.5 py-3">
          <SectionLabel icon="folder">หมายเลขคดี</SectionLabel>
          <span className="shrink-0 text-right text-[14px] font-bold tabular-nums text-ink">
            {a.case_no || '—'}
          </span>
        </div>

        {/* 5. ชื่อโจทก์ - จำเลย */}
        <section className="mt-4">
          <SectionLabel icon="users">ชื่อโจทก์ - จำเลย</SectionLabel>
          <div className="mt-2 rounded-[14px] border border-line bg-white p-3.5">
            <PartyLines appt={a} />
          </div>
        </section>

        {/* 6. นัดอะไร */}
        <section className="mt-4">
          <SectionLabel icon="scale">นัดอะไร</SectionLabel>
          <div className="mt-2 rounded-[14px] bg-[#EAF1F8] px-3.5 py-3 text-[15px] font-bold leading-snug text-ink">
            {hearing || '—'}
          </div>
        </section>

        {/* 7. Note */}
        {a.note ? (
          <section className="mt-4">
            <SectionLabel icon="fileText">Note</SectionLabel>
            <div className="mt-2 whitespace-pre-wrap rounded-[14px] bg-[#F8F6F1] px-3.5 py-3 text-[13.5px] leading-relaxed text-ink">
              {a.note}
            </div>
          </section>
        ) : null}

        <div className="mt-6 border-t border-line pt-4">
          <div className="text-[11px] font-bold tracking-[0.04em] text-muted">ปฏิทินและการเดินทาง</div>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <ActionLink href={gcalLink(a)} icon="calendar" label="Google" />
            <ActionButton onClick={() => downloadICS(a)} icon="download" label="ไฟล์ปฏิทิน" />
            <ActionLink href={appleMapsLink(mapsQuery)} icon="navigation" label="แผนที่" />
          </div>
        </div>

        <div className="mt-4">
          <div className="text-[11px] font-bold tracking-[0.04em] text-muted">ส่งต่อให้ลูกความ / ทีม</div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void shareAppointment(a)}
              className="ios-btn bg-iosBg font-bold text-iosBlue"
            >
              <Icon name="share" size={17} />
              แชร์นัดหมาย
            </button>
            <button
              type="button"
              onClick={() => void copyShareLink()}
              className="ios-btn bg-iosBg font-bold text-iosBlue"
            >
              <Icon name={copied ? 'check' : 'link'} size={17} />
              {copied ? 'คัดลอกแล้ว' : 'คัดลอกลิงก์แชร์'}
            </button>
          </div>
          <div className="mt-1.5 px-1 text-[11px] leading-relaxed text-muted">
            ลิงก์แชร์เปิดดูได้อย่างเดียว ไม่ต้องเข้าสู่ระบบ
          </div>
        </div>

        {canEdit ? (
          <div className="mt-4 border-t border-line pt-4">
            <div className="text-[11px] font-bold tracking-[0.04em] text-muted">จัดการนัดหมาย</div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onEdit(a)}
                className="ios-btn border border-line bg-white font-bold text-ink"
              >
                <Icon name="edit" size={17} />
                แก้ไข
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggle(a.id)
                  onClose()
                }}
                className="ios-btn bg-ink font-bold text-white"
              >
                <Icon name={a.status === 'done' ? 'refresh' : 'check'} size={17} />
                {a.status === 'done' ? 'ยังไม่เสร็จ' : 'ทำเครื่องหมายเสร็จ'}
              </button>
            </div>
            <button
              type="button"
              onClick={() => onAskDelete(a)}
              className="ios-btn mt-2 w-full bg-white text-[14px] font-bold text-iosRed active:bg-red-50"
            >
              <Icon name="trash" size={16} />
              ลบรายการนี้
            </button>
          </div>
        ) : (
          <div className="mt-4 flex flex-col items-center gap-2 rounded-[14px] border border-line bg-[#F8F6F1] p-3 text-center">
            <div className="flex items-center gap-1.5 text-[13px] text-muted">
              <Icon name="lock" size={14} />
              โหมดดูอย่างเดียว — แก้ไขหรือลบไม่ได้
            </div>
            {onRequireLogin && (
              <button type="button" onClick={onRequireLogin} className="ios-btn w-full bg-ink font-bold text-white">
                เข้าสู่ระบบเพื่อแก้ไข
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function SectionLabel({
  icon,
  children,
}: {
  icon: Parameters<typeof Icon>[0]['name']
  children: ReactNode
}) {
  return (
    <div className="flex items-center gap-1.5 text-[11px] font-bold text-muted">
      <Icon name={icon} size={13} />
      {children}
    </div>
  )
}

function InfoTile({
  icon,
  label,
  children,
}: {
  icon: Parameters<typeof Icon>[0]['name']
  label: string
  children: ReactNode
}) {
  return (
    <div className="rounded-[14px] border border-line bg-white p-3.5">
      <SectionLabel icon={icon}>{label}</SectionLabel>
      <div className="mt-1.5">{children}</div>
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
      type="button"
      onClick={onClick}
      className="flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-[14px] border border-line bg-white text-[12px] font-semibold text-ink transition-colors active:bg-iosBg"
    >
      <Icon name={icon} size={18} />
      {label}
    </button>
  )
}
