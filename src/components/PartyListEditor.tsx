import { useState } from 'react'
import { cleanNames, parseNames } from '../lib/appointments'
import Icon from './Icon'

/** ช่องกรอกชื่อคู่ความแบบเพิ่มได้หลายคน (พิมพ์แล้วกดเพิ่ม หรือคั่นด้วย comma) */
export default function PartyListEditor({
  id,
  label,
  hint,
  names,
  onChange,
  placeholder,
  tone = 'blue',
}: {
  id?: string
  label: string
  hint?: string
  names: string[]
  onChange: (names: string[]) => void
  placeholder?: string
  tone?: 'blue' | 'orange' | 'purple' | 'brown'
}) {
  const [text, setText] = useState('')
  const badge =
    tone === 'orange'
      ? 'bg-[#FBF1E3] text-iosOrange'
      : tone === 'purple'
        ? 'bg-[#F1ECF8] text-[#5B3E8A]'
        : tone === 'brown'
          ? 'bg-[#F3EFE6] text-[#6B5A3A]'
          : 'bg-[#EAF1F8] text-iosBlue'

  const add = () => {
    const incoming = parseNames(text)
    if (incoming.length === 0) return
    onChange(cleanNames([...names, ...incoming]))
    setText('')
  }

  const remove = (name: string) => onChange(names.filter((n) => n !== name))

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-[12px] font-semibold text-muted">
          {label}
          {names.length > 0 ? ` (${names.length})` : ''}
        </label>
        {hint && <span className="text-[11px] text-muted">{hint}</span>}
      </div>

      {names.length > 0 && (
        <ul className="mb-2 flex flex-col gap-1.5">
          {names.map((n) => (
            <li
              key={n}
              className="flex min-h-[44px] items-center gap-2 rounded-[12px] border border-line bg-[#F8F6F1] pl-3 pr-1"
            >
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${badge}`}>
                {label.replace(/\s*\(.*\)$/, '')}
              </span>
              <span className="min-w-0 flex-1 break-words py-2 text-[14px] font-semibold leading-snug">
                {n}
              </span>
              <button
                type="button"
                onClick={() => remove(n)}
                aria-label={`ลบ ${n} ออกจาก${label}`}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors active:bg-white"
              >
                <Icon name="x" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex gap-2">
        <input
          id={id}
          className="ios-input min-w-0 flex-1"
          placeholder={placeholder ?? `พิมพ์ชื่อ${label}…`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              // กันไม่ให้ Enter ในช่องรายชื่อไป submit ฟอร์มทั้งฟอร์ม
              e.preventDefault()
              add()
            }
          }}
        />
        <button
          type="button"
          onClick={add}
          disabled={!text.trim()}
          className="ios-btn shrink-0 border border-line bg-white px-3.5 text-[13px] font-bold text-iosBlue"
        >
          <Icon name="plus" size={16} />
          เพิ่ม
        </button>
      </div>
    </div>
  )
}
