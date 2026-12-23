import { useEffect, useState } from 'react'
import type { Upcoming } from '../hooks/useUpcoming'
import type { Appointment } from '../types'
import { appleMapsLink } from '../lib/share'
import { thaiTimeLabel } from '../lib/thai'
import { extractPhone } from '../lib/phone'
import Icon from './Icon'

interface CourtContact {
  address?: string
  tel?: string
}

export default function UpcomingBanner({
  up,
  onOpen,
}: {
  up: Upcoming | null
  onOpen?: (a: Appointment) => void
}) {
  const item = up?.item ?? null
  const soon = up ? up.minsLeft <= 60 : false
  const [info, setInfo] = useState<CourtContact | null>(null)

  // โหลดรายชื่อศาลแบบ lazy เฉพาะตอนมีนัดใกล้ถึง เพื่อไม่ให้ข้อมูลศาล (~115KB) ติดไปกับ JS ก้อนแรก
  useEffect(() => {
    if (!soon || !item) return
    let alive = true
    void import('../data/courts')
      .then((m) => {
        if (alive) setInfo(m.COURT_INFO[item.court] ?? null)
      })
      .catch(() => {
        /* ignore */
      })
    return () => {
      alive = false
    }
  }, [soon, item])

  if (!up || !item) return null
  const { minsLeft } = up
  const urgent = minsLeft <= 15
  const span = (m: number) =>
    m >= 1440
      ? `${Math.floor(m / 1440)} วัน`
      : m >= 120
        ? `${Math.floor(m / 60)} ชม.${m % 60 ? ` ${m % 60} น.` : ''}`
        : m >= 60
          ? `1 ชม.${m > 60 ? ` ${m - 60} น.` : ''}`
          : `${m} นาที`
  const label =
    minsLeft < 0
      ? `เริ่มไปแล้ว ${span(Math.abs(minsLeft))}`
      : minsLeft === 0
        ? 'กำลังเริ่มตอนนี้'
        : `อีก ${span(minsLeft)}`
  const phone = extractPhone(info?.tel)
  const mapsQuery = info?.address ? `${item.court} ${info.address}` : item.court
  return (
    <div
      className={`rounded-[18px] border ${
        urgent
          ? 'border-[#F1C8C2] bg-[#FDF1EF]'
          : soon
            ? 'border-[#EBD7B4] bg-[#FBF4E8]'
            : 'border-line bg-white shadow-card'
      }`}
    >
      <button
        type="button"
        onClick={() => onOpen?.(item)}
        className="flex w-full items-start gap-3 rounded-[18px] p-3.5 text-left transition-transform active:scale-[0.99]"
      >
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white ${
            urgent ? 'bg-iosRed' : soon ? 'bg-iosOrange' : 'bg-ink'
          }`}
        >
          <Icon name={urgent ? 'alertCircle' : 'bell'} size={18} />
        </div>
        <div className="min-w-0 flex-1">
          <div
            className={`text-[12px] font-bold ${
              urgent ? 'text-iosRed' : soon ? 'text-iosOrange' : 'text-muted'
            }`}
          >
            {label} · {minsLeft < 0 ? 'เลยเวลาแล้ว' : 'นัดถัดไป'}
          </div>
          <div className="mt-0.5 text-[16px] font-bold leading-snug">
            {thaiTimeLabel(item.start_time)} · {item.hearing_type || item.client_name}
          </div>
          <div className="mt-0.5 flex items-center gap-1 text-[13px] text-muted">
            <Icon name="mapPin" size={13} className="shrink-0" />
            <span className="truncate">
              {item.court}
              {item.room ? ` ${item.room}` : ''} · {item.owner}
            </span>
          </div>
        </div>
        <Icon name="chevronRight" size={18} className="mt-1 shrink-0 text-muted" />
      </button>

      {soon && (
        <div className="flex flex-wrap gap-2 border-t border-black/5 px-3.5 pb-3.5 pt-2.5">
          {phone ? (
            <a
              href={`tel:${phone}`}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line bg-white px-3.5 text-[13px] font-semibold text-ink"
            >
              <Icon name="phone" size={14} />
              โทรศาล
            </a>
          ) : null}
          <a
            href={appleMapsLink(mapsQuery)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line bg-white px-3.5 text-[13px] font-semibold text-ink"
          >
            <Icon name="navigation" size={14} />
            แผนที่ไปศาล
          </a>
        </div>
      )}
    </div>
  )
}
