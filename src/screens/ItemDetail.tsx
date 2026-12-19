import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { ConfirmDialog, ItemImage, useToast } from '../components/ui'
import { db, displayName, missingTags } from '../lib/db'
import { COLOURS } from '../lib/tags'

function wornText(count: number, last: number | null): string {
  if (!count || !last) return 'Not worn yet'
  const days = Math.floor((Date.now() - last) / 86_400_000)
  const when = days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`
  return `Last worn ${when} · worn ${count} ${count === 1 ? 'time' : 'times'}`
}

function ItemMenu({ id, onDelete }: { id: string; onDelete: () => void }) {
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
      <button type="button" className="icon-btn" aria-label="More actions" aria-haspopup="true" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="more" strokeWidth={3} />
      </button>
      {open && (
        <ul className="menu-list">
          <li>
            <Link to={`/item/${id}/edit`}>
              <Icon name="edit" size={20} />
              Edit
            </Link>
          </li>
          <li>
            <button type="button" className="danger" onClick={() => { setOpen(false); onDelete() }}>
              <Icon name="trash" size={20} />
              Delete
            </button>
          </li>
        </ul>
      )}
    </div>
  )
}

export function ItemDetail() {
  const { id = '' } = useParams()
  const item = useLiveQuery(() => db.items.get(id).then((i) => i ?? null), [id])
  const [toast, showToast] = useToast()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const navigate = useNavigate()

  if (item === undefined) return null
  if (item === null) {
    return (
      <main className="screen no-nav">
        <p className="hint">This item no longer exists.</p>
        <Link to="/" className="btn">
          Back to wardrobe
        </Link>
      </main>
    )
  }

  const wornToday = item.lastWorn !== null && new Date(item.lastWorn).toDateString() === new Date().toDateString()
  const needs = missingTags(item)
  const rows: [string, React.ReactNode][] = [
    ['Type', item.type || '—'],
    [
      'Colour',
      item.colours.length
        ? item.colours.map((c) => (
            <span key={c} className="row" style={{ gap: 6 }}>
              <span className="swatch" style={{ background: COLOURS[c] }} />
              {c}
            </span>
          ))
        : '—',
    ],
    ['Style', item.styles.join(', ') || '—'],
    ['Occasion', item.occasions.join(', ') || 'Everyday'],
    ['Warmth', item.warmth.join(', ') || '—'],
    ['Fabric', item.fabrics.join(', ') || '—'],
    ['Pattern', item.pattern || 'Plain'],
  ]
  if (item.finishes.length) rows.push(['Finish', item.finishes.join(', ')])
  if (item.uncomfortable) rows.push(['Comfort', 'Uncomfortable'])
  if (item.rainFriendly) rows.push(['Rain', 'Rain-friendly'])

  return (
    <>
      <main className="screen no-nav">
        <div className="top-bar">
          <Link to="/" className="icon-btn" aria-label="Back to wardrobe">
            <Icon name="back" />
          </Link>
          <span className="spacer" />
          <ItemMenu id={id} onDelete={() => setConfirmDelete(true)} />
        </div>

        <div className="hero-photo">
          <ItemImage id={item.id} kind="photo" blob={item.photo} alt={displayName(item)} />
        </div>

        <div>
          <h1 style={{ margin: 0, fontSize: 24, letterSpacing: '-0.02em' }}>{displayName(item)}</h1>
          <p className="subtitle">{wornText(item.wornCount, item.lastWorn)}</p>
        </div>

        {needs.length > 0 && (
          <div className="banner">
            Needs {needs.join(', ')} before it appears in outfits.{' '}
            <Link to={`/item/${id}/edit`} style={{ textDecoration: 'underline', fontWeight: 600 }}>
              Tag it now
            </Link>
          </div>
        )}

        <div className="row">
          <button
            type="button"
            className="chip"
            aria-pressed={wornToday}
            onClick={async () => {
              if (wornToday) {
                await db.items.update(id, { wornCount: Math.max(0, item.wornCount - 1), lastWorn: null })
                showToast('Removed today’s wear')
              } else {
                await db.items.update(id, { wornCount: item.wornCount + 1, lastWorn: Date.now() })
                showToast('Marked as worn today')
              }
            }}
          >
            <Icon name="calendar" size={18} />
            {wornToday ? 'Worn today' : 'Wore it today'}
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={item.inLaundry}
            onClick={() => db.items.update(id, { inLaundry: !item.inLaundry })}
          >
            <Icon name="laundry" size={18} />
            {item.inLaundry ? 'In laundry' : 'Mark in laundry'}
          </button>
        </div>

        <dl className="tag-table card">
          {rows.map(([k, v]) => (
            <div key={k} style={{ display: 'contents' }}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </main>
      <ConfirmDialog
        open={confirmDelete}
        title="Delete this item?"
        body={`The ${displayName(item).toLowerCase()} is removed from your wardrobe. This can’t be undone unless you restore a backup.`}
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setConfirmDelete(false)
          navigate('/', { replace: true })
          await db.items.delete(id)
        }}
      />
      {toast}
    </>
  )
}
