import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { COLOURS, subtypesOf } from '../lib/tags'
import { Icon } from './Icon'

// Item photos never change after they are added, so their object URLs are cached by
// item id. Live queries return new Blob objects on every change; without the cache each
// change would swap the URL and briefly blank the image.
const urlCache = new Map<string, string>()
const URL_CACHE_MAX = 800

function cachedUrl(key: string, blob: Blob): string {
  const hit = urlCache.get(key)
  if (hit) {
    urlCache.delete(key)
    urlCache.set(key, hit)
    return hit
  }
  const url = URL.createObjectURL(blob)
  urlCache.set(key, url)
  if (urlCache.size > URL_CACHE_MAX) {
    const [oldKey, oldUrl] = urlCache.entries().next().value!
    urlCache.delete(oldKey)
    URL.revokeObjectURL(oldUrl)
  }
  return url
}

export function ItemImage({ id, kind, blob, alt = '' }: { id: string; kind: 'thumb' | 'photo'; blob: Blob | undefined; alt?: string }) {
  if (!blob) return null
  // The size tells a re-cropped photo apart from the old one.
  return <img src={cachedUrl(`${id}:${kind}:${blob.size}`, blob)} alt={alt} decoding="async" />
}

export function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Main">
      <NavLink to="/" end>
        <Icon name="hanger" />
        Wardrobe
      </NavLink>
      <NavLink to="/create" className="create" aria-label="Create outfit">
        <Icon name="sparkle" size={28} />
      </NavLink>
      <NavLink to="/favourites">
        <Icon name="heart" />
        Favourites
      </NavLink>
    </nav>
  )
}

/** A bottom sheet built on <dialog>, so focus, Escape and the backdrop behave natively. */
export function Sheet({
  open,
  title,
  onClose,
  children,
  footer,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      {open && (
        <>
          <div className="sheet-head">
            <h2 id={titleId}>{title}</h2>
            <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
              <Icon name="close" />
            </button>
          </div>
          <div className="sheet-body">{children}</div>
          {footer && <div className="sheet-foot">{footer}</div>}
        </>
      )}
    </dialog>
  )
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  danger,
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  body: ReactNode
  confirmLabel: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} className="confirm" aria-labelledby={titleId} onClose={onCancel}>
      <h2 id={titleId}>{title}</h2>
      <p>{body}</p>
      <div className="row">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          className="btn primary"
          style={danger ? { background: 'var(--danger)', borderColor: 'var(--danger)', color: '#fff' } : undefined}
          onClick={onConfirm}
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  )
}

/** A small dialog that asks for one line of text. An empty answer is allowed and passed on as ''. */
export function PromptDialog({
  open,
  title,
  label,
  initial,
  placeholder,
  hint,
  confirmLabel = 'Save',
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  label: string
  initial: string
  placeholder?: string
  hint?: string
  confirmLabel?: string
  onConfirm: (value: string) => void
  onCancel: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [value, setValue] = useState(initial)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      setValue(initial)
      d.showModal()
    }
    if (!open && d.open) d.close()
  }, [open, initial])
  return (
    <dialog ref={ref} className="confirm" aria-labelledby={titleId} onClose={onCancel}>
      <form
        method="dialog"
        onSubmit={(e) => {
          e.preventDefault()
          onConfirm(value.trim())
        }}
      >
        <h2 id={titleId}>{title}</h2>
        <label className="field-label">
          {label}
          <input className="text-input" value={value} placeholder={placeholder} maxLength={60} onChange={(e) => setValue(e.target.value)} />
          {hint && (
            <span className="hint" style={{ fontWeight: 400 }}>
              {hint}
            </span>
          )}
        </label>
        <div className="row">
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="btn primary">
            {confirmLabel}
          </button>
        </div>
      </form>
    </dialog>
  )
}

interface ChipGroupProps {
  legend: string
  note?: string
  options: readonly string[]
  selected: string[]
  /** Single choice: picking one replaces the others; picking it again clears it. */
  single?: boolean
  /** Show numbers for the order of selection (used for colours). */
  ordered?: boolean
  max?: number
  swatches?: boolean
  /** Show this many options until "Show all" is tapped; selected ones always show. 0 shows all. */
  collapseAfter?: number
  onChange: (next: string[]) => void
}

export function ChipGroup({ legend, note, options, selected, single, ordered, max, swatches, collapseAfter = 6, onChange }: ChipGroupProps) {
  const [expanded, setExpanded] = useState(false)
  const collapsible = collapseAfter > 0 && options.length > collapseAfter + 1
  const visible = collapsible && !expanded ? options.filter((o, i) => i < collapseAfter || selected.includes(o)) : options
  const hidden = options.length - visible.length
  const toggle = (value: string) => {
    const on = selected.includes(value)
    if (single) return onChange(on ? [] : [value])
    if (on) return onChange(selected.filter((v) => v !== value))
    if (max && selected.length >= max) return
    onChange([...selected, value])
  }
  return (
    <fieldset className="chip-group">
      <legend>
        {legend} {note && <span className="legend-note">· {note}</span>}
      </legend>
      <div className="chips">
        {visible.map((o) => {
          const index = selected.indexOf(o)
          const on = index >= 0
          return (
            <button key={o} type="button" className="chip" aria-pressed={on} onClick={() => toggle(o)}>
              {swatches && COLOURS[o] && <span className="swatch" style={{ background: COLOURS[o] }} />}
              {o}
              {ordered && on && <span className="order">{index + 1}</span>}
            </button>
          )
        })}
        {collapsible && (expanded || hidden > 0) && (
          <button type="button" className="chip more" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? 'Show fewer' : `${hidden} more`}
            <Icon name={expanded ? 'chevronUp' : 'chevronDown'} size={16} />
          </button>
        )}
      </div>
    </fieldset>
  )
}

/** The optional kind of a type, such as Heels for Shoes, in a box under Type. Nothing for types without kinds. */
export function KindChips({ type, subtype, onChange }: { type: string; subtype: string | undefined; onChange: (subtype: string) => void }) {
  const kinds = subtypesOf(type)
  if (!kinds.length) return null
  return (
    <div className="kind-box">
      <ChipGroup
        legend={`Kind of ${type.toLowerCase()}`}
        note="optional"
        options={kinds}
        selected={subtype && kinds.includes(subtype) ? [subtype] : []}
        single
        collapseAfter={0}
        onChange={(v) => onChange(v[0] ?? '')}
      />
    </div>
  )
}

export function Switch({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string
  hint?: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  const id = useId()
  return (
    <div className="switch-row">
      <label className="text" htmlFor={id}>
        {label}
        {hint && <span>{hint}</span>}
      </label>
      <input id={id} type="checkbox" role="switch" className="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </div>
  )
}

export function useToast(): [ReactNode, (message: string) => void] {
  const [message, setMessage] = useState<string | null>(null)
  useEffect(() => {
    if (!message) return
    const t = setTimeout(() => setMessage(null), 3000)
    return () => clearTimeout(t)
  }, [message])
  const node = message ? (
    <div className="toast" role="status">
      {message}
    </div>
  ) : (
    <div className="sr-only" role="status" />
  )
  return [node, setMessage]
}

/**
 * An error that stays until the cause is fixed or the action is tried again: never a toast.
 * It is announced to screen readers and scrolled into view when it appears, so it can't be
 * missed below the fold. Give it a new key on each failed attempt to scroll to it again.
 */
export function ErrorMessage({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ref.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'center' })
  }, [])
  return (
    <div ref={ref} className="banner error" role="alert">
      <Icon name="alert" size={20} />
      <span>{children}</span>
    </div>
  )
}

export function EmptyState({ icon, title, children }: { icon: Parameters<typeof Icon>[0]['name']; title: string; children: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon name={icon} size={32} />
      </div>
      <h2>{title}</h2>
      {children}
    </div>
  )
}

export interface MenuAction {
  label: string
  icon: Parameters<typeof Icon>[0]['name']
  /** A link, or an action to run. */
  to?: string
  onSelect?: () => void
  danger?: boolean
}

/** A three-dot button that opens a small list of actions. */
export function OverflowMenu({ actions, label = 'More actions' }: { actions: MenuAction[]; label?: string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])
  return (
    <div className="menu" ref={ref}>
      <button type="button" className="icon-btn" aria-label={label} aria-haspopup="true" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="more" strokeWidth={3} />
      </button>
      {open && (
        <ul className="menu-list">
          {actions.map((a) => (
            <li key={a.label}>
              {a.to ? (
                <Link to={a.to} className={a.danger ? 'danger' : undefined}>
                  <Icon name={a.icon} size={20} />
                  {a.label}
                </Link>
              ) : (
                <button
                  type="button"
                  className={a.danger ? 'danger' : undefined}
                  onClick={() => {
                    setOpen(false)
                    a.onSelect?.()
                  }}
                >
                  <Icon name={a.icon} size={20} />
                  {a.label}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
