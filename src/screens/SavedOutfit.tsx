import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { OutfitBoard } from '../components/OutfitBoard'
import { BottomNav, ConfirmDialog, OverflowMenu, PromptDialog, useToast } from '../components/ui'
import { db, outfitName, type Item } from '../lib/db'
import { openSaved, wearItems, wearSaved } from '../lib/outfitState'

function dateText(ms: number | null): string {
  if (!ms) return 'Never'
  const d = new Date(ms)
  if (d.toDateString() === new Date().toDateString()) return 'Today'
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

export function SavedOutfitScreen() {
  const { id = '' } = useParams()
  const outfit = useLiveQuery(() => db.outfits.get(id).then((o) => o ?? null), [id])
  const items = useLiveQuery(() => db.items.toArray(), [])
  const navigate = useNavigate()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [undo, setUndo] = useState<{ items: Awaited<ReturnType<typeof wearItems>>; saved: Awaited<ReturnType<typeof wearSaved>> } | null>(null)
  const [toast, showToast] = useToast()

  if (outfit === undefined || !items) return null
  if (outfit === null) {
    return (
      <main className="screen">
        <p className="hint">This outfit is no longer saved.</p>
        <Link to="/favourites" className="btn">
          Back to Favourites
        </Link>
      </main>
    )
  }

  const pieces = outfit.itemIds.flatMap((pid) => items.find((i) => i.id === pid) ?? []) as Item[]
  const missing = outfit.itemIds.length - pieces.length
  const tags = [outfit.weather ?? 'Any weather', outfit.occasion ?? 'Any occasion', outfit.style ?? 'Any style']

  const wear = async () => {
    if (undo) {
      await db.transaction('rw', db.items, db.outfits, async () => {
        for (const u of undo.items) await db.items.update(u.id, { wornCount: u.wornCount, lastWorn: u.lastWorn })
        if (undo.saved) await db.outfits.update(undo.saved.id, { wornCount: undo.saved.wornCount, lastWorn: undo.saved.lastWorn })
      })
      setUndo(null)
      showToast('Removed today’s wear')
    } else {
      setUndo({ items: await wearItems(pieces.map((p) => p.id)), saved: await wearSaved(outfit.id) })
      showToast('Marked every piece as worn today')
    }
  }

  return (
    <>
      <main className="screen">
        <div className="top-bar">
          <Link to="/favourites" className="icon-btn" aria-label="Back to Favourites">
            <Icon name="back" />
          </Link>
          <div className="title-block">
            <h1 className="item-title">{outfitName(outfit)}</h1>
            <p className="subtitle">Saved outfit</p>
          </div>
          <OverflowMenu
            actions={[
              { label: 'Rename', icon: 'edit', onSelect: () => setRenaming(true) },
              {
                label: 'Edit pieces',
                icon: 'shuffle',
                onSelect: () => {
                  openSaved(outfit, items)
                  navigate('/outfit')
                },
              },
              { label: 'Delete', icon: 'trash', danger: true, onSelect: () => setConfirmDelete(true) },
            ]}
          />
        </div>

        <OutfitBoard pieces={pieces} />

        {missing > 0 && (
          <div className="banner">
            {missing === 1 ? 'One piece was' : `${missing} pieces were`} deleted from your wardrobe since you saved this.
          </div>
        )}

        <div className="chips">
          {tags.map((t) => (
            <span key={t} className="chip static">
              {t}
            </span>
          ))}
        </div>

        {outfit.reason && <p className="reason-text">{outfit.reason}</p>}

        <dl className="stats card">
          <div>
            <dt>Times worn</dt>
            <dd>{outfit.wornCount}</dd>
          </div>
          <div>
            <dt>Last worn</dt>
            <dd>{dateText(outfit.lastWorn)}</dd>
          </div>
        </dl>

        <button type="button" className="btn primary block" aria-pressed={!!undo} onClick={wear}>
          <Icon name={undo ? 'check' : 'calendar'} size={20} />
          {undo ? 'Worn today' : 'Wear today'}
        </button>
      </main>
      <BottomNav />

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this outfit?"
        body="It’s removed from Favourites. The clothes stay in your wardrobe."
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setConfirmDelete(false)
          navigate('/favourites', { replace: true })
          await db.outfits.delete(outfit.id)
        }}
      />
      <PromptDialog
        open={renaming}
        title="Rename outfit"
        label="Name"
        initial={outfit.name ?? ''}
        placeholder={outfit.title}
        hint="Leave empty to use the suggested name."
        onCancel={() => setRenaming(false)}
        onConfirm={async (name) => {
          setRenaming(false)
          await db.outfits.update(outfit.id, { name })
        }}
      />
      {toast}
    </>
  )
}
