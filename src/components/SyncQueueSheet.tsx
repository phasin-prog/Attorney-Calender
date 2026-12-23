import { useMemo, type ReactNode } from 'react'
import { getAppointmentQueue, useAppointments } from '../store/useAppointments'
import { getCaseQueue, useCases } from '../store/useCases'
import { hasCloud } from '../lib/supabase'
import { useModal } from '../hooks/useModal'
import Icon from './Icon'

/** แผงดูคิวรายการที่บันทึกในเครื่องแล้วแต่ยังรอซิงก์ขึ้นฐานข้อมูล */
export default function SyncQueueSheet({
  open,
  onClose,
  onRetry,
}: {
  open: boolean
  onClose: () => void
  onRetry: () => void
}) {
  const panelRef = useModal<HTMLDivElement>(open, onClose)
  const apptPending = useAppointments((s) => s.pending)
  const casePending = useCases((s) => s.pending)
  const apptSyncing = useAppointments((s) => s.syncing)
  const caseSyncing = useCases((s) => s.syncing)
  const apptError = useAppointments((s) => s.syncError)
  const caseError = useCases((s) => s.error)
  // pending เปลี่ยนเมื่อไหร่ ให้คำนวณรายการใหม่จาก outbox ล่าสุด
  const queue = useMemo(
    () => ({
      appointments: getAppointmentQueue(),
      cases: getCaseQueue(),
    }),
    [apptPending, casePending],
  )
  if (!open) return null

  const syncing = apptSyncing || caseSyncing
  const error = apptError || (caseError && caseError !== 'TABLE_MISSING' ? caseError : null)
  const total = queue.appointments.length + queue.cases.length

  const fmtTime = (at: number) => {
    try {
      return new Date(at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })
    } catch {
      return ''
    }
  }

  return (
    <div className="fixed inset-0 z-[62]" role="dialog" aria-modal="true" aria-label="คิวรอซิงก์">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div
        ref={panelRef}
        className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[88dvh] max-w-md flex-col rounded-t-[24px] bg-white shadow-xl"
      >
        <div className="mx-auto mb-1 mt-2.5 h-1.5 w-12 shrink-0 rounded-full bg-line" />
        <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-1">
          <div className="min-w-0">
            <div className="text-[20px] font-extrabold leading-tight tracking-[-0.01em]">คิวรอซิงก์</div>
            <div className="mt-0.5 text-[12px] leading-relaxed text-muted">
              {hasCloud()
                ? 'รายการถูกบันทึกในเครื่องแล้ว จะส่งขึ้นฐานข้อมูลอัตโนมัติเมื่อออนไลน์'
                : 'โหมดออฟไลน์ในเครื่อง — รายการจะส่งขึ้นฐานข้อมูลเมื่อเชื่อมต่อสำนักงาน'}
            </div>
          </div>
          <button type="button" onClick={onClose} className="icon-btn shrink-0" aria-label="ปิด" autoFocus>
            <Icon name="x" size={18} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-2">
          {total === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-[16px] border border-line bg-[#F8F6F1] px-5 py-8 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                <Icon name="checkCircle" size={20} />
              </div>
              <div className="text-[15px] font-bold">ซิงก์ครบแล้ว</div>
              <div className="text-[13px] text-muted">ไม่มีรายการค้างในเครื่องนี้</div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {queue.appointments.length > 0 && (
                <QueueGroup title="นัดหมาย" count={queue.appointments.length}>
                  {queue.appointments.map((q) => (
                    <QueueRow
                      key={q.id}
                      title={q.title}
                      kind={q.kind}
                      time={fmtTime(q.at)}
                    />
                  ))}
                </QueueGroup>
              )}
              {queue.cases.length > 0 && (
                <QueueGroup title="คดี" count={queue.cases.length}>
                  {queue.cases.map((q) => (
                    <QueueRow
                      key={q.id}
                      title={q.title}
                      kind={q.kind}
                      time={fmtTime(q.at)}
                    />
                  ))}
                </QueueGroup>
              )}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-3 break-words rounded-[12px] border border-[#F1C8C2] bg-[#FDF1EF] p-3 font-mono text-[11px] leading-relaxed text-[#6b1f17]"
            >
              {error}
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-line bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
          <button
            type="button"
            onClick={onRetry}
            disabled={syncing}
            className="ios-btn w-full bg-ink font-bold text-white"
          >
            <Icon name="refresh" size={17} className={syncing ? 'animate-spin' : undefined} />
            {syncing ? 'กำลังซิงก์…' : total > 0 ? `ลองซิงก์อีกครั้ง (${total})` : 'ตรวจสอบการซิงก์'}
          </button>
        </div>
      </div>
    </div>
  )
}

function QueueGroup({
  title,
  count,
  children,
}: {
  title: string
  count: number
  children: ReactNode
}) {
  return (
    <div>
      <div className="mb-1.5 text-[12px] font-bold text-muted">
        {title} ({count})
      </div>
      <div className="flex flex-col gap-1.5">{children}</div>
    </div>
  )
}

function QueueRow({
  title,
  kind,
  time,
}: {
  title: string
  kind: 'upsert' | 'delete'
  time: string
}) {
  const isDelete = kind === 'delete'
  return (
    <div className="flex min-h-[48px] items-center gap-3 rounded-[14px] border border-line bg-[#F8F6F1] px-3.5 py-2.5">
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
          isDelete ? 'bg-red-50 text-iosRed' : 'bg-[#EAF1F8] text-iosBlue'
        }`}
      >
        <Icon name={isDelete ? 'trash' : 'refresh'} size={15} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[14px] font-semibold">{title}</div>
        <div className="mt-0.5 text-[11px] text-muted">
          {isDelete ? 'ลบ' : 'บันทึก/แก้ไข'}
          {time ? ` · ${time} น.` : ''}
        </div>
      </div>
      <span
        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
          isDelete ? 'bg-red-50 text-iosRed' : 'bg-[#FBF4E8] text-iosOrange'
        }`}
      >
        รอส่ง
      </span>
    </div>
  )
}
