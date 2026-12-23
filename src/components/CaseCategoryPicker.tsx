import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CASE_CATEGORY_GROUPS,
  CASE_CATEGORY_OPTIONS,
  findCategoryByAbbr,
  type CaseCategoryOption,
} from '../data/caseCategories'
import Icon from './Icon'

/**
 * Drop Down ประเภทคดีตามแบบศาล (จัดกลุ่ม ก/ข/ค/ง) พร้อมช่องพิมพ์ค้นหา/พิมพ์เพิ่มเองได้
 * ค่า value ที่เก็บคือ "อักษรย่อ" ตามประกาศสำนักศาลยุติธรรม
 */
export default function CaseCategoryPicker({
  id,
  value,
  onChange,
}: {
  id?: string
  value: string
  onChange: (abbr: string, option?: CaseCategoryOption) => void
}) {
  const selected = useMemo(() => findCategoryByAbbr(value), [value])
  const [text, setText] = useState(() => selected?.label ?? value)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const boxRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  // ถ้า value เปลี่ยนจากภายนอก (เช่น เลือกจากที่อื่น) ให้ซิงก์ข้อความ
  useEffect(() => {
    const opt = findCategoryByAbbr(value)
    const label = opt?.label ?? value
    setText((prev) => {
      const prevOpt = findCategoryByAbbr(prev)
      if (prev === label || (prevOpt && prevOpt.abbr === value)) return label
      // ถ้าผู้ใช้พิมพ์เองอยู่ ไม่บังคับเปลี่ยน
      if (prev && !opt && prev === value) return prev
      return label
    })
  }, [value])

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  const query = text.trim().toLowerCase()
  const showingSelectedLabel = Boolean(selected && text === selected.label)

  const filtered = useMemo(() => {
    if (!query || showingSelectedLabel) return CASE_CATEGORY_OPTIONS
    return CASE_CATEGORY_OPTIONS.filter(
      (o) =>
        o.abbr.toLowerCase().includes(query) ||
        o.label.toLowerCase().includes(query) ||
        o.group.toLowerCase().includes(query),
    )
  }, [query, showingSelectedLabel])

  useEffect(() => {
    setActive(0)
  }, [query, open])

  useEffect(() => {
    if (!open) return
    const el = listRef.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`)
    el?.scrollIntoView({ block: 'nearest' })
  }, [active, open])

  const select = (opt: CaseCategoryOption) => {
    onChange(opt.abbr, opt)
    setText(opt.label)
    setOpen(false)
  }

  const handleText = (t: string) => {
    setText(t)
    setOpen(true)
    const byLabel = CASE_CATEGORY_OPTIONS.find((o) => o.label === t.trim())
    const byAbbr = CASE_CATEGORY_OPTIONS.find((o) => o.abbr === t.trim())
    const match = byLabel ?? byAbbr
    if (match) onChange(match.abbr, match)
    else onChange(t.trim())
  }

  return (
    <div>
      <div className="relative" ref={boxRef}>
        <input
          id={id}
          className="ios-input pr-10"
          role="combobox"
          aria-expanded={open}
          aria-controls="case-category-listbox"
          aria-autocomplete="list"
          aria-activedescendant={open && filtered[active] ? `case-cat-${active}` : undefined}
          placeholder="เลือกประเภทคดี หรือพิมพ์ค้นหา/พิมพ์เพิ่มเอง…"
          value={text}
          onChange={(e) => handleText(e.target.value)}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setOpen(true)
              setActive((i) => Math.min(i + 1, Math.max(0, filtered.length - 1)))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setOpen(true)
              setActive((i) => Math.max(i - 1, 0))
            } else if (e.key === 'Enter' && open && filtered[active]) {
              e.preventDefault()
              select(filtered[active])
            } else if (e.key === 'Escape' && open) {
              e.preventDefault()
              e.stopPropagation()
              setOpen(false)
            } else if (e.key === 'Tab') {
              setOpen(false)
            }
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label="เปิดรายการประเภทคดี"
          onClick={() => setOpen((v) => !v)}
          className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-muted"
        >
          <Icon name="chevronDown" size={17} />
        </button>

        {open && (
          <div
            ref={listRef}
            id="case-category-listbox"
            role="listbox"
            className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-[14px] border border-line bg-white py-1 shadow-xl"
          >
            {filtered.length === 0 ? (
              <div className="px-4 py-3 text-[13px] text-muted">
                ไม่พบในรายการ — ใช้ข้อความ “{text.trim() || '-'}” เป็นอักษรย่อ/ประเภทคดีได้เลย
              </div>
            ) : (
              CASE_CATEGORY_GROUPS.map((g) => {
                const opts = g.options.filter((o) => filtered.includes(o))
                if (opts.length === 0) return null
                return (
                  <div key={g.name}>
                    <div className="bg-[#F8F6F1] px-3.5 py-1.5 text-[11px] font-bold text-muted">
                      {g.name}
                    </div>
                    {opts.map((o) => {
                      const idx = filtered.indexOf(o)
                      const isActive = idx === active
                      const isSelected = o.abbr === value && o.label === text
                      return (
                        <button
                          key={`${g.name}-${o.abbr}-${o.label}`}
                          id={`case-cat-${idx}`}
                          data-idx={idx}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onMouseEnter={() => setActive(idx)}
                          onClick={() => select(o)}
                          className={`flex w-full items-start gap-2.5 px-3.5 py-2 text-left text-[14px] leading-snug ${
                            isActive ? 'bg-iosBg' : 'bg-white'
                          }`}
                        >
                          <span className="mt-0.5 inline-flex min-w-[44px] shrink-0 justify-center rounded-full bg-[#EAF1F8] px-2 py-0.5 text-[12px] font-bold text-iosBlue">
                            {o.abbr}
                          </span>
                          <span className="min-w-0 flex-1">{o.label}</span>
                          {isSelected && <Icon name="check" size={15} className="mt-1 shrink-0 text-iosBlue" />}
                        </button>
                      )
                    })}
                  </div>
                )
              })
            )}
          </div>
        )}
      </div>
      <div className="mt-1 text-[11px] leading-relaxed text-muted">
        อักษรย่อที่ใช้: <span className="font-bold text-ink">{value || '-'}</span>
        {selected ? ` · ${selected.label}` : ''}
      </div>
    </div>
  )
}
