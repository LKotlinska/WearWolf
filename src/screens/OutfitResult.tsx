import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { OutfitBoard } from '../components/OutfitBoard'
import { BottomNav, ErrorMessage, ItemImage, Sheet, useToast } from '../components/ui'
import { db, displayName, type Item } from '../lib/db'
import { alternatives, eligible, layersWork, scoreOutfit, slotOf, SLOT_WORD, type OutfitSettings, type Slot } from '../lib/outfit'
import {
  addPiece,
  createOutfit,
  removePiece,
  setVote,
  swapPiece,
  toggleLock,
  toggleSaved,
  toggleWorn,
  useCurrentOutfit,
} from '../lib/outfitState'

/** Slots that can be left out of an outfit. */
const OPTIONAL: Slot[] = ['layer', 'legwear', 'accessory', 'shoes']

function fitsText(s: OutfitSettings): string {
  const parts = [s.weather ? `${s.weather.toLowerCase()} weather` : null, s.occasion?.toLowerCase()].filter(Boolean)
  return parts.length ? `Fits ${parts.join(', ')}.` : 'Fits any weather and occasion.'
}

export function OutfitResult() {
  const current = useCurrentOutfit()
  const items = useLiveQuery(() => db.items.toArray(), [])
  const [swapping, setSwapping] = useState<Item | null>(null)
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{ text: string; attempt: number } | null>(null)
  const [toast, showToast] = useToast()

  const byId = useMemo(() => new Map((items ?? []).map((i) => [i.id, i])), [items])
  if (!current) return <Navigate to="/create" replace />
  if (!items) return null
  const pieces = current.itemIds.flatMap((id) => byId.get(id) ?? [])
  const s = current.settings

  const shuffle = async () => {
    setBusy(true)
    const message = await createOutfit(s, current.locked)
    setBusy(false)
    setError((e) => (message ? { text: message, attempt: (e?.attempt ?? 0) + 1 } : null))
  }

  const subtitle = [s.style ?? 'Any style', s.comfy && 'Comfy only', s.rain && 'Rain', s.startId && 'Built around a piece']
    .filter(Boolean)
    .join(' · ')

  return (
    <>
      <main className="screen result-screen">
        <div className="top-bar">
          <Link to="/create" className="icon-btn" aria-label="Back to settings">
            <Icon name="back" />
          </Link>
          <div className="title-block">
            <h1 className="item-title">
              {s.weather ?? 'Any weather'} · {s.occasion ?? 'Any occasion'}
            </h1>
            <p className="subtitle">{subtitle}</p>
          </div>
        </div>

        <OutfitBoard pieces={pieces} locked={current.locked} onPiece={setSwapping} onAdd={() => setAdding(true)} />

        <div className="reason" aria-live="polite">
          <strong>{current.title}</strong>
          {current.reason && <p>{current.reason}</p>}
          {current.locked.length > 0 && (
            <p className="hint">
              <Icon name="lock" size={14} /> Locked pieces stay when you shuffle. Tap a piece to unlock it.
            </p>
          )}
        </div>

        {error && <ErrorMessage key={error.attempt}>{error.text}</ErrorMessage>}

        <div className="result-actions">
          <button type="button" className="btn primary shuffle" disabled={busy} onClick={shuffle}>
            <Icon name="shuffle" size={20} />
            Shuffle
          </button>
          <button
            type="button"
            className="btn"
            aria-pressed={!!current.savedId}
            onClick={async () => showToast((await toggleSaved()) ? 'Saved to Favourites' : 'Removed from Favourites')}
          >
            <Icon name="heart" size={20} fill={current.savedId ? 'currentColor' : 'none'} />
            {current.savedId ? 'Saved' : 'Save'}
          </button>
          <button
            type="button"
            className="btn"
            aria-pressed={!!current.wornUndo}
            onClick={async () => showToast((await toggleWorn()) ? 'Marked every piece as worn today' : 'Removed today’s wear')}
          >
            <Icon name={current.wornUndo ? 'check' : 'calendar'} size={20} />
            {current.wornUndo ? 'Worn today' : 'Wear today'}
          </button>
        </div>

        <div className="vote-row">
          <span className="hint">Good suggestion?</span>
          <button
            type="button"
            className="icon-btn bordered"
            aria-label="Good suggestion"
            aria-pressed={current.vote === 1}
            onClick={async () => {
              await setVote(current.vote === 1 ? null : 1)
              if (current.vote !== 1) showToast('Thanks. Combinations like this come up more.')
            }}
          >
            <Icon name="thumbUp" size={20} />
          </button>
          <button
            type="button"
            className="icon-btn bordered"
            aria-label="Not a good suggestion"
            onClick={async () => {
              await setVote(-1)
              showToast('You won’t see this combination again')
              await shuffle()
            }}
          >
            <Icon name="thumbDown" size={20} />
          </button>
        </div>
      </main>
      <BottomNav />

      <SwapSheet
        piece={swapping}
        pieces={pieces}
        items={items}
        locked={!!swapping && current.locked.includes(swapping.id)}
        settings={s}
        onClose={() => setSwapping(null)}
        onSwap={async (next) => {
          if (!swapping) return
          await swapPiece(swapping.id, next.id)
          setSwapping(null)
        }}
        onLock={() => {
          if (!swapping) return
          toggleLock(swapping.id)
          setSwapping(null)
        }}
        onRemove={async () => {
          if (!swapping) return
          await removePiece(swapping.id)
          setSwapping(null)
        }}
      />
      <AddSheet
        open={adding}
        pieces={pieces}
        items={items}
        settings={s}
        onClose={() => setAdding(false)}
        onAdd={async (item) => {
          await addPiece(item.id)
          setAdding(false)
        }}
      />
      {toast}
    </>
  )
}

function OptionRow({ item, why, badge, onClick }: { item: Item; why: string; badge?: string; onClick?: () => void }) {
  const body = (
    <>
      <span className="option-thumb">
        <ItemImage id={item.id} kind="thumb" blob={item.thumb} />
      </span>
      <span className="option-text">
        <strong>{displayName(item)}</strong>
        <span className="hint">{why}</span>
      </span>
      {badge && <span className="badge-soft">{badge}</span>}
    </>
  )
  return onClick ? (
    <button type="button" className="option-row" onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className="option-row current">{body}</div>
  )
}

function SwapSheet({
  piece,
  pieces,
  items,
  locked,
  settings,
  onClose,
  onSwap,
  onLock,
  onRemove,
}: {
  piece: Item | null
  pieces: Item[]
  items: Item[]
  locked: boolean
  settings: OutfitSettings
  onClose: () => void
  onSwap: (item: Item) => void
  onLock: () => void
  onRemove: () => void
}) {
  const alts = useMemo(() => (piece ? alternatives(items, pieces, piece, settings).slice(0, 12) : []), [piece, items, pieces, settings])
  const slot = piece ? slotOf(piece) : null
  const word = slot ? SLOT_WORD[slot] : 'piece'

  return (
    <Sheet
      open={!!piece}
      title={`Swap ${word}`}
      onClose={onClose}
      footer={
        <div className="row sheet-actions">
          {slot && OPTIONAL.includes(slot) && (
            <button type="button" className="btn" onClick={onRemove}>
              <Icon name="close" size={20} />
              Remove
            </button>
          )}
          <button type="button" className="btn primary" onClick={onLock}>
            <Icon name="lock" size={20} />
            {locked ? 'Unlock' : 'Lock this piece'}
          </button>
        </div>
      }
    >
      <p className="hint">
        {fitsText(settings)} Best match first.
      </p>
      {piece && (
        <div className="option-list">
          <OptionRow item={piece} why="What you have now" badge="Current" />
          {alts.map((a, i) => (
            <OptionRow key={a.item.id} item={a.item} why={a.why} badge={i === 0 ? 'Best match' : undefined} onClick={() => onSwap(a.item)} />
          ))}
          {alts.length === 0 && <p className="hint">Nothing else fits this slot with these settings.</p>}
        </div>
      )}
    </Sheet>
  )
}

function AddSheet({
  open,
  pieces,
  items,
  settings,
  onClose,
  onAdd,
}: {
  open: boolean
  pieces: Item[]
  items: Item[]
  settings: OutfitSettings
  onClose: () => void
  onAdd: (item: Item) => void
}) {
  const options = useMemo(() => {
    if (!open) return []
    const slots = new Set(pieces.map(slotOf))
    const types = new Set(pieces.map((p) => p.type))
    const hasLegs = pieces.some((p) => p.type === 'Skirt' || p.type === 'Shorts' || p.type === 'Dress')
    return eligible(items, settings)
      .filter((i) => {
        if (pieces.some((p) => p.id === i.id)) return false
        const slot = slotOf(i)
        if (slot === 'accessory') return !types.has(i.type)
        if (slot === 'legwear') return hasLegs && !slots.has('legwear')
        if (slot === 'shoes') return !slots.has('shoes')
        // Another layer, or a shirt worn open over a T-shirt, when they layer the way people wear them.
        if (slot === 'layer' || (slot === 'top' && i.type === 'Shirt')) return layersWork([...pieces, i])
        return false
      })
      .map((item) => ({ item, outfit: scoreOutfit([...pieces, item], { settings }) }))
      .sort((a, b) => b.outfit.score - a.outfit.score)
      .slice(0, 15)
  }, [open, pieces, items, settings])

  return (
    <Sheet open={open} title="Add a piece" onClose={onClose}>
      <p className="hint">A layer, an open shirt, shoes, tights or an accessory. Best match first.</p>
      <div className="option-list">
        {options.map((o) => (
          <OptionRow key={o.item.id} item={o.item} why={`${o.item.type} · ${o.outfit.title}`} onClick={() => onAdd(o.item)} />
        ))}
        {options.length === 0 && <p className="hint">Nothing else fits with these settings.</p>}
      </div>
    </Sheet>
  )
}
