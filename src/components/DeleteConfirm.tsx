import { useRef, useState } from 'react'
import type { Appointment } from '../types'
import { thaiDateLabel, thaiTimeLabel } from '../lib/thai'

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

  const start = () => {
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
      <div className="absolute inset-0 bg-black/50" onClick={() => { stop(); onClose() }} />
      <div className="absolute inset-x-0 bottom-0 mx-auto max-w-md rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl">
        {step === 1 ? (
          <>
            <div className="text-[20px] font-extrabold">🗑️ ลบนักนี้?</div>
            <div className="mt-2 rounded-2xl bg-amber-50 p-3 text-[15px]">
              <div className="font-bold">
                {thaiTimeLabel(item.start_time)} · {item.client_name}
              </div>
              <div className="text-gray-600">
                {thaiDateLabel(item.date)} · {item.court} · งาน: {item.owner}
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button onClick={onClose} className="ios-btn bg-iosBg font-bold">
                เก็บไว้
              </button>
              <button onClick={() => setStep(2)} className="ios-btn bg-amber-500 font-bold text-white">
                ไปต่อ →
              </button>
            </div>
          </>
        ) : (
          <div className="rounded-2xl bg-red-50 p-1">
            <div className="text-[20px] font-extrabold text-iosRed">🛑 ยืนยันครั้งที่ 2 — ลบถาวร!</div>
            <ul className="mt-2 list-disc pl-5 text-[15px] font-semibold text-red-900">
              <li>นัดนี้จะหายจากทุกเครื่องทันที</li>
              <li>กู้คืนไม่ได้</li>
              <li>แจ้งทนาย {item.owner} ก่อนลบ</li>
            </ul>
            <button
              onPointerDown={start}
              onPointerUp={stop}
              onPointerLeave={stop}
              onContextMenu={(e) => e.preventDefault()}
              className="relative mt-3 w-full overflow-hidden rounded-xl bg-iosRed py-4 font-extrabold text-white select-none"
            >
              <span
                className="absolute inset-y-0 left-0 bg-black/30"
                style={{ width: `${Math.round(hold * 100)}%` }}
              />
              <span className="relative">กดค้างเพื่อลบถาวร ⏳</span>
            </button>
            <button onClick={() => { stop(); onClose() }} className="ios-btn mt-2 w-full bg-white font-bold">
              ไม่ลบแล้ว
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
