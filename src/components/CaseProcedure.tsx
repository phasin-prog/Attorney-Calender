import type { LegalCase } from '../types'
import {
  PROCEDURE_LABEL,
  getStageIndex,
  getStages,
} from '../data/caseStages'
import Icon from './Icon'

/** แสดงลำดับขั้นตอนการดำเนินคดี (แพ่ง/อาญา) + เลื่อนขั้นได้ */
export default function CaseProcedure({
  item,
  canEdit,
  onSetStage,
}: {
  item: LegalCase
  canEdit: boolean
  onSetStage: (stageKey: string) => void | Promise<void>
}) {
  const track = item.procedure_type === 'criminal' ? 'criminal' : 'civil'
  const steps = getStages(track)
  const currentIdx = getStageIndex(track, item.stage)
  const current = currentIdx >= 0 ? steps[currentIdx] : null
  const prev = currentIdx > 0 ? steps[currentIdx - 1] : null
  const next = currentIdx >= 0 && currentIdx < steps.length - 1 ? steps[currentIdx + 1] : null

  return (
    <section className="mt-4 rounded-[14px] border border-line bg-[#F8F6F1] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[12px] font-bold text-ink">
          <Icon name="scale" size={14} />
          ขั้นตอนการดำเนินคดี
        </div>
        <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-iosBlue ring-1 ring-inset ring-line">
          {PROCEDURE_LABEL[track]}
        </span>
      </div>

      {current ? (
        <div className="mt-2.5 rounded-[12px] border border-[#CFE0F2] bg-white p-3">
          <div className="text-[11px] font-bold text-iosBlue">
            ขั้นที่ {currentIdx + 1} จาก {steps.length}
          </div>
          <div className="mt-0.5 text-[15px] font-extrabold leading-snug">{current.label}</div>
          <div className="mt-1 text-[12px] leading-relaxed text-muted">{current.detail}</div>
          {canEdit && (prev || next) && (
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!prev}
                onClick={() => prev && void onSetStage(prev.key)}
                className="ios-btn min-h-[40px] border border-line bg-white text-[12px] font-semibold text-ink disabled:opacity-35"
              >
                <Icon name="chevronLeft" size={15} />
                ขั้นก่อนหน้า
              </button>
              <button
                type="button"
                disabled={!next}
                onClick={() => next && void onSetStage(next.key)}
                className="ios-btn min-h-[40px] bg-iosBlue text-[12px] font-bold text-white disabled:opacity-35"
              >
                ขั้นถัดไป
                <Icon name="chevronRight" size={15} />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-2.5 rounded-[12px] border border-dashed border-line bg-white p-3 text-center">
          <div className="text-[13px] font-semibold text-muted">ยังไม่ได้ระบุขั้นตอนปัจจุบัน</div>
          {canEdit && steps[0] && (
            <button
              type="button"
              onClick={() => void onSetStage(steps[0].key)}
              className="ios-btn mt-2 min-h-[40px] w-full bg-iosBlue text-[13px] font-bold text-white"
            >
              เริ่มขั้นที่ 1: {steps[0].label}
            </button>
          )}
        </div>
      )}

      <ol className="mt-3 flex flex-col gap-0.5">
        {steps.map((s, i) => {
          const isDone = currentIdx >= 0 && i < currentIdx
          const isCurrent = i === currentIdx
          return (
            <li key={s.key}>
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => void onSetStage(s.key)}
                aria-current={isCurrent ? 'step' : undefined}
                className={`flex w-full items-start gap-2.5 rounded-[10px] px-2 py-2 text-left text-[13px] leading-snug transition-colors disabled:cursor-default ${
                  isCurrent ? 'bg-[#EAF1F8] font-bold text-iosBlue' : isDone ? 'text-ink' : 'text-muted'
                } ${canEdit && !isCurrent ? 'active:bg-white' : ''}`}
              >
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                    isCurrent
                      ? 'bg-iosBlue text-white'
                      : isDone
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white text-muted ring-1 ring-inset ring-line'
                  }`}
                >
                  {isDone ? <Icon name="check" size={11} strokeWidth={2.4} /> : i + 1}
                </span>
                <span className={`min-w-0 flex-1 ${isCurrent ? '' : 'font-medium'}`}>{s.label}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
