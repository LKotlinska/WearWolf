import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { ItemImage, EmptyState, useToast } from '../components/ui'
import { db, displayName, missingTags } from '../lib/db'
import { TagTogetherSheet } from './TagTogetherSheet'

export function ToTag() {
  const navigate = useNavigate()
  const items = useLiveQuery(
    async () => (await db.items.orderBy('createdAt').toArray()).filter((i) => missingTags(i).length > 0),
    [],
  )
  const [selected, setSelected] = useState<string[]>([])
  const [sheetOpen, setSheetOpen] = useState(false)
  const [toast, showToast] = useToast()

  if (!items) return null
  const ids = items.map((i) => i.id)
  const sel = selected.filter((id) => ids.includes(id))
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  return (
    <>
      <main className="screen no-nav">
        <div className="top-bar">
          <Link to="/" className="icon-btn" aria-label="Back to wardrobe">
            <Icon name="back" />
          </Link>
          <h1>To tag</h1>
          {items.length > 0 && (
            <button type="button" className="btn danger-text" style={{ color: 'var(--sel)' }} onClick={() => setSelected(sel.length === ids.length ? [] : ids)}>
              {sel.length === ids.length ? 'Select none' : 'Select all'}
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <EmptyState icon="check" title="Everything is tagged">
            <p>All your clothes can be used in outfits.</p>
            <Link to="/" className="btn">
              Back to wardrobe
            </Link>
          </EmptyState>
        ) : (
          <>
            <p className="hint">
              {items.length} {items.length === 1 ? 'item isn’t' : 'items aren’t'} suggested in outfits yet. Select several to tag them
              together, or tap one to tag it alone.
            </p>
            <ul className="list" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {items.map((item) => (
                <li key={item.id} className="list-row">
                  <input
                    type="checkbox"
                    className="checkbox"
                    aria-label={`Select ${displayName(item)}`}
                    checked={sel.includes(item.id)}
                    onChange={() => toggle(item.id)}
                  />
                  <Link to={`/item/${item.id}/edit?queue=${ids.join(',')}`} className="row" style={{ flex: 1, minWidth: 0, gap: 12 }}>
                    <span className="thumb">
                      <ItemImage id={item.id} kind="thumb" blob={item.thumb} />
                    </span>
                    <span className="text">
                      <strong>{displayName(item)}</strong>
                      <span>Needs {missingTags(item).join(', ')}</span>
                    </span>
                    <Icon name="chevronRight" size={20} />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>

      {items.length > 0 && (
        <div className="action-bar">
          <div className="action-bar-inner">
            <button type="button" className="btn primary block" disabled={!sel.length} onClick={() => setSheetOpen(true)}>
              {sel.length === 1 ? "Tag 1 item" : sel.length ? `Tag ${sel.length} together` : 'Select items to tag together'}
            </button>
          </div>
        </div>
      )}

      <TagTogetherSheet
        open={sheetOpen}
        ids={sel}
        onClose={() => setSheetOpen(false)}
        onApplied={(n) => {
          setSheetOpen(false)
          setSelected([])
          showToast(`Tagged ${n} ${n === 1 ? 'item' : 'items'}`)
        }}
        onEditOneByOne={() => {
          setSheetOpen(false)
          navigate(`/item/${sel[0]}/edit?queue=${sel.join(',')}`)
        }}
      />
      {toast}
    </>
  )
}
