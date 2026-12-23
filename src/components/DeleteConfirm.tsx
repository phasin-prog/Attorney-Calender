import { useEffect, useRef, useState } from 'react'
import type { Appointment } from '../types'
import { thaiDateLabel, thaiTimeLabel } from '../lib/thai'
import { useModal } from '../hooks/useModal'
import Icon from './Icon'

const HOLD_MS = 1200

/** ลบแบบยืนยัน 2 ชั้น ชั้นที่ 2 ต้องกดค้าง (กันมือลั่นบน iPhone) */
export default function DeleteConfirm({
  item,
  onClose,
  onConfirm,
}: {
  item: Appointment
  onClose: () => void
  onConfirm: (id: string) => void
}) {
  const [step, setStep] = useState<1 | 2>(1)
  const [hold, setHold] = useState(0)
  const timer = useRef<number | null>(null)

  const stop = () => {
    if (timer.current !== null) window.clearInterval(timer.current)
    timer.current = null
    setHold(0)
  }

  useEffect(() => stop, [])

  const panelRef = useModal<HTMLDivElement>(true, () => {
    stop()
    onClose()
  })

  const start = () => {
    if (timer.current !== null) return
    const t0 = Date.now()
    timer.current = window.setInterval(() => {
      const p = (Date.now() - t0) / HOLD_MS
      if (p >= 1) {
        stop()
        onConfirm(item.id)
      } else {
        setHold(p)
      }
    }, 30)
  }

  return (
    <div className="fixed inset-0 z-[60]" role="alertdialog" aria-modal="true" aria-label="ยืนยันการลบ">
      <div
        className="absolute inset-0 bg-black/45"
        onClick={() => {
          stop()
          onClose()
        }}
      />
      <div
        ref={panelRef}
        className="absolute inset-x-0 bottom-0 mx-auto max-w-md rounded-t-[24px] bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl"
      >
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-line" />
        {step === 1 ? (
          <>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-iosRed">
                <Icon name="trash" size={18} />
              </div>
              <div className="text-[20px] font-extrabold">ลบนัดนี้?</div>
            </div>
            <div className="mt-3 rounded-[14px] border border-line bg-[#F8F6F1] p-3.5 text-[14px]">
              <div className="font-bold">
                {thaiTimeLabel(item.start_time)} · {item.hearing_type || item.client_name}
              </div>
              <div className="mt-0.5 text-muted">
                {thaiDateLabel(item.date)} · {item.court} · งาน: {item.owner}
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button onClick={onClose} className="ios-btn border border-line bg-white font-bold" autoFocus>
                เก็บไว้
              </button>
              <button onClick={() => setStep(2)} className="ios-btn bg-iosRed font-bold text-white">
                ดำเนินการต่อ
                <Icon name="chevronRight" size={17} />
              </button>
            </div>
          </>
        ) : (
          <div className="rounded-[16px] border border-[#F1C8C2] bg-[#FDF1EF] p-4">
            <div className="flex items-start gap-2.5">
              <Icon name="alertTriangle" size={20} className="mt-0.5 shrink-0 text-iosRed" />
              <div className="text-[18px] font-extrabold leading-snug text-iosRed">ยืนยันครั้งที่ 2</div>
            </div>
            <ul className="mt-3 flex flex-col gap-1.5 pl-7 text-[14px] font-medium text-[#6b1f17]">
              <li className="list-disc">นัดนี้จะหายจากทุกเครื่องทันที</li>
              <li className="list-disc">กด “เลิกทำ” ในแถบแจ้งเตือนเพื่อกู้คืนได้ภายในไม่กี่วินาที</li>
              <li className="list-disc">แจ้งผู้รับผิดชอบ ({item.owner}) ก่อนลบ</li>
            </ul>
            <button
              onPointerDown={start}
              onPointerUp={stop}
              onPointerLeave={stop}
              onPointerCancel={stop}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault()
                  start()
                }
              }}
              onKeyUp={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault()
                  stop()
                }
              }}
              onBlur={stop}
              onContextMenu={(e) => e.preventDefault()}
              className="relative mt-4 min-h-[52px] w-full touch-none select-none overflow-hidden rounded-[14px] bg-iosRed px-4 text-[15px] font-extrabold text-white"
            >
              <span
                className="pointer-events-none absolute inset-y-0 left-0 bg-black/25"
                style={{ width: `${Math.round(hold * 100)}%` }}
              />
              <span className="relative">กดค้างเพื่อลบนัดนี้</span>
            </button>
            <button
              onClick={() => {
                stop()
                onClose()
              }}
              className="ios-btn mt-2 w-full border border-line bg-white font-bold"
            >
              ไม่ลบแล้ว
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
