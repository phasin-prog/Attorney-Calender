import { useMemo, type ReactNode } from 'react'
import { appleMapsLink, decodeShare, downloadICS, gcalLink } from '../lib/share'
import { COURT_INFO } from '../data/courts'
import { SIDE_LABEL, type Appointment } from '../types'
import { thaiFullDate, thaiTimeRange, thaiTimeWords } from '../lib/thai'
import { appointmentTitle } from '../lib/appointments'
import { extractPhone } from '../lib/phone'
import Icon from './Icon'
import PartyLines from './PartyLines'

/** หน้าเปิดจากลิงก์แชร์ #/v/xxxx — อ่านอย่างเดียว ไม่ต้อง login */
export default function SharedView({ code }: { code: string }) {
  const d = useMemo(() => decodeShare(code), [code])

  if (!d) {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-md items-center justify-center bg-iosBg p-6">
        <div className="ios-card flex flex-col items-center gap-2 p-6 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-iosRed">
            <Icon name="alertCircle" size={22} />
          </div>
          <div className="text-[18px] font-extrabold">ลิงก์ไม่ถูกต้อง</div>
          <div className="text-[14px] text-muted">ขอให้ผู้ส่งคัดลอกลิงก์มาใหม่อีกครั้ง</div>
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
    hearing_type: d.h || undefined,
    plaintiffs: d.pl ?? [],
    defendants: d.df ?? [],
    petitioners: d.pe ?? [],
    objectors: d.ob ?? [],
    note: d.t || undefined,
    status: 'confirmed',
    created_at: '',
  }
  const info = COURT_INFO[d.c]
  const mapsQuery = info?.address ? `${d.c} ${info.address}` : d.c
  const courtTel = extractPhone(info?.tel)

  return (
    <div className="mx-auto min-h-dvh w-full max-w-md bg-iosBg px-3.5 py-6">
      <div className="ios-card p-5">
        <div className="flex items-center gap-1.5 text-[12px] font-bold text-muted">
          <Icon name="share" size={14} />
          นัดหมายทนาย · แชร์ให้ดู
        </div>
        <div className="mt-1.5 text-[24px] font-extrabold leading-tight tracking-[-0.01em]">
          {appointmentTitle(a)}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-bold">
          {d.sd ? (
            <span
              className={`rounded-full px-2.5 py-1 ${
                d.sd === 'plaintiff' ? 'bg-[#EAF1F8] text-iosBlue' : 'bg-[#FBF1E3] text-iosOrange'
              }`}
            >
              ฝ่าย{SIDE_LABEL[d.sd]}
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1 rounded-full bg-iosBg px-2.5 py-1 text-muted">
            <Icon name="user" size={11} />
            งาน: {d.o}
          </span>
        </div>
        <dl className="mt-4 flex flex-col divide-y divide-line">
          <ShareRow icon="mapPin" label="ศาล / สถานที่">
            <span className="font-semibold">
              {d.c}
              {d.r ? ` ${d.r}` : ''}
            </span>
            {info?.address ? (
              <div className="mt-1 text-[13px] leading-relaxed text-muted">{info.address}</div>
            ) : null}
            {info?.tel && courtTel ? (
              <a
                href={`tel:${courtTel}`}
                className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-semibold text-iosBlue"
              >
                <Icon name="phone" size={15} />
                {info.tel}
              </a>
            ) : null}
          </ShareRow>
          <ShareRow icon="calendar" label="วันที่">
            <span className="font-semibold">{thaiFullDate(d.d)}</span>
          </ShareRow>
          <ShareRow icon="clock" label="เวลา">
            <span className="font-semibold tabular-nums">
              {thaiTimeRange(d.s, d.e)}
            </span>
            <div className="mt-0.5 text-[13px] text-muted">
              {thaiTimeWords(d.s)} ถึง {thaiTimeWords(d.e)}
            </div>
          </ShareRow>
          <ShareRow icon="folder" label="หมายเลขคดี">
            <span className="font-semibold tabular-nums">{d.k || '—'}</span>
          </ShareRow>
          <ShareRow icon="users" label="ชื่อโจทก์ - จำเลย">
            <PartyLines appt={a} />
          </ShareRow>
          <ShareRow icon="scale" label="นัดอะไร">
            <span className="font-semibold">{d.h?.trim() || '—'}</span>
          </ShareRow>
          {d.t ? (
            <ShareRow icon="fileText" label="Note">
              <div className="whitespace-pre-wrap rounded-xl bg-iosBg p-3 text-[14px] leading-relaxed">{d.t}</div>
            </ShareRow>
          ) : null}
        </dl>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <a
            href={gcalLink(a)}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-[14px] border border-line bg-white text-[12px] font-semibold text-ink transition-colors active:bg-iosBg"
          >
            <Icon name="calendar" size={18} />
            Google
          </a>
          <button
            onClick={() => downloadICS(a)}
            className="flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-[14px] border border-line bg-white text-[12px] font-semibold text-ink transition-colors active:bg-iosBg"
          >
            <Icon name="download" size={18} />
            ปฏิทิน
          </button>
          <a
            href={appleMapsLink(mapsQuery)}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-[14px] border border-line bg-white text-[12px] font-semibold text-ink transition-colors active:bg-iosBg"
          >
            <Icon name="navigation" size={18} />
            แผนที่
          </a>
        </div>
        <button
          onClick={() => {
            location.hash = ''
            location.reload()
          }}
          className="ios-btn mt-3 w-full bg-ink font-bold text-white"
        >
          เปิดแอปนัดหมายทนาย
          <Icon name="chevronRight" size={17} />
        </button>
      </div>
    </div>
  )
}

function ShareRow({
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
