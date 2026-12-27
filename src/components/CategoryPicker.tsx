import { useState } from 'react'
import { useCategoryOptions, type CategoryOption } from '../lib/stores'
import { SECTIONS, type Section } from '../lib/tags'
import { CategoryIcon, LineIcon, SECTION_ICON } from './CategoryIcon'
import { Icon } from './Icon'

function SectionTabs({ section, counts, onChange }: { section: Section; counts?: Record<Section, number>; onChange: (s: Section) => void }) {
  return (
    <div className="segmented section-tabs" role="group" aria-label="Section">
      {SECTIONS.map((s) => (
        <button key={s} type="button" aria-pressed={section === s} onClick={() => onChange(s)}>
          <LineIcon name={SECTION_ICON[s]} size={20} />
          {s}
          {counts?.[s] ? <span className="tab-count">{counts[s]}</span> : null}
        </button>
      ))}
    </div>
  )
}

function Row({
  category,
  selected,
  open,
  summary,
  onHead,
  children,
}: {
  category: CategoryOption
  selected: boolean
  open: boolean
  summary?: string
  onHead: () => void
  children?: React.ReactNode
}) {
  const hasSubs = category.subs.length > 0
  return (
    <div className={`cat-row${selected ? ' selected' : ''}`}>
      <button type="button" className="cat-head" aria-pressed={hasSubs ? undefined : selected} aria-expanded={hasSubs ? open : undefined} onClick={onHead}>
        <span className="cat-icon">
          <CategoryIcon label={category.label} section={category.section} />
        </span>
        <span className="cat-text">
          {category.label}
          {summary && <span className="cat-summary">{summary}</span>}
        </span>
        {hasSubs ? <Icon name="chevronDown" size={20} /> : selected && <Icon name="check" size={20} strokeWidth={2.5} />}
      </button>
      {open && children}
    </div>
  )
}

/**
 * Pick one category, then optionally one sub-category: section tabs over a list that opens
 * a category's sub-categories. Once picked, it folds to one line with a Change button.
 */
export function CategoryPicker({
  type,
  subtype,
  onChange,
}: {
  type: string
  subtype: string | undefined
  onChange: (type: string, subtype: string) => void
}) {
  const categories = useCategoryOptions()
  const current = categories.find((c) => c.label === type)
  const [expanded, setExpanded] = useState(false)
  const [section, setSection] = useState<Section>(current?.section ?? 'Clothing')
  const [open, setOpen] = useState<string | null>(current?.subs.length ? current.label : null)
  const kind = subtype && current?.subs.includes(subtype) ? subtype : ''

  const legend = (
    <legend>
      Category <span className="legend-note">· {type ? (current?.subs.length ? 'sub-category optional' : 'picked') : 'pick one'}</span>
    </legend>
  )

  if (type && !expanded) {
    return (
      <fieldset className="chip-group">
        {legend}
        <div className="cat-picked">
          <span className="cat-icon">
            <CategoryIcon label={type} section={current?.section} />
          </span>
          <span className="cat-text">
            {type}
            {kind && <span className="cat-summary">{kind}</span>}
          </span>
          <button
            type="button"
            className="btn small"
            onClick={() => {
              setSection(current?.section ?? section)
              setOpen(current?.subs.length ? type : null)
              setExpanded(true)
            }}
          >
            Change
          </button>
        </div>
      </fieldset>
    )
  }

  return (
    <fieldset className="chip-group">
      {legend}
      <SectionTabs section={section} onChange={setSection} />
      <div className="cat-list">
        {categories
          .filter((c) => c.section === section)
          .map((c) => {
            const selected = c.label === type
            const hasSubs = c.subs.length > 0
            return (
              <Row
                key={c.label}
                category={c}
                selected={selected}
                open={open === c.label}
                summary={selected && kind ? kind : undefined}
                onHead={() => {
                  if (!hasSubs) {
                    onChange(selected ? '' : c.label, '')
                    setExpanded(false)
                    return
                  }
                  setOpen(open === c.label ? null : c.label)
                  if (!selected) onChange(c.label, '')
                  setExpanded(true)
                }}
              >
                <div className="chips cat-subs" role="group" aria-label={`Kind of ${c.label.toLowerCase()}`}>
                  {c.subs.map((s) => {
                    const on = selected && kind === s
                    return (
                      <button
                        key={s}
                        type="button"
                        className="chip"
                        aria-pressed={on}
                        onClick={() => {
                          onChange(c.label, on ? '' : s)
                          if (!on) setExpanded(false)
                        }}
                      >
                        {s}
                      </button>
                    )
                  })}
                </div>
              </Row>
            )
          })}
      </div>
    </fieldset>
  )
}

/**
 * Filter by categories and sub-categories. "Any" means the whole category; picking sub-categories narrows it.
 * Sub-category labels are shared between categories (Maxi for dresses and skirts), as in the filter itself.
 */
export function CategoryFilter({
  types,
  kinds,
  onChange,
}: {
  types: string[]
  kinds: string[]
  onChange: (types: string[], kinds: string[]) => void
}) {
  const categories = useCategoryOptions()
  const [section, setSection] = useState<Section>('Clothing')
  const [open, setOpen] = useState<string | null>(null)
  const counts = Object.fromEntries(SECTIONS.map((s) => [s, categories.filter((c) => c.section === s && types.includes(c.label)).length])) as Record<Section, number>

  return (
    <fieldset className="chip-group">
      <legend>Category</legend>
      <SectionTabs section={section} counts={counts} onChange={setSection} />
      <div className="cat-list">
        {categories
          .filter((c) => c.section === section)
          .map((c) => {
            const selected = types.includes(c.label)
            const picked = kinds.filter((k) => c.subs.includes(k))
            const withoutThis = types.filter((t) => t !== c.label)
            const kindsWithoutThis = kinds.filter((k) => !c.subs.includes(k))
            return (
              <Row
                key={c.label}
                category={c}
                selected={selected}
                open={open === c.label}
                summary={selected && c.subs.length ? (picked.length ? picked.join(', ') : 'Any') : undefined}
                onHead={() => {
                  if (c.subs.length) setOpen(open === c.label ? null : c.label)
                  else onChange(selected ? withoutThis : [...types, c.label], kinds)
                }}
              >
                <div className="chips cat-subs" role="group" aria-label={`Kind of ${c.label.toLowerCase()}`}>
                  <button
                    type="button"
                    className="chip"
                    aria-pressed={selected && !picked.length}
                    onClick={() => (selected && !picked.length ? onChange(withoutThis, kindsWithoutThis) : onChange(selected ? types : [...types, c.label], kindsWithoutThis))}
                  >
                    Any
                  </button>
                  {c.subs.map((s) => {
                    const on = selected && picked.includes(s)
                    return (
                      <button
                        key={s}
                        type="button"
                        className="chip"
                        aria-pressed={on}
                        onClick={() => onChange(selected ? types : [...types, c.label], on ? kinds.filter((k) => k !== s) : [...kinds, s])}
                      >
                        {s}
                      </button>
                    )
                  })}
                </div>
              </Row>
            )
          })}
      </div>
    </fieldset>
  )
}
