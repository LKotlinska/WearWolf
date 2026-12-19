import type { Item } from '../lib/db'
import { displayName } from '../lib/db'
import { slotOf, sortPieces, type Slot } from '../lib/outfit'
import { Icon } from './Icon'
import { ItemImage } from './ui'

const LEFT: Slot[] = ['top', 'onePiece', 'bottom', 'legwear']

/**
 * The pieces laid out as if on a bed, photographed from above: the main pieces
 * large on the left, the layer, accessories and shoes on the right.
 */
export function OutfitBoard({
  pieces,
  locked = [],
  onPiece,
  onAdd,
}: {
  pieces: Item[]
  locked?: string[]
  /** Tap a piece. Without it, pieces link nowhere and show no lock. */
  onPiece?: (item: Item) => void
  /** Show an "Add" tile. */
  onAdd?: () => void
}) {
  const sorted = sortPieces(pieces)
  const left = sorted.filter((p) => LEFT.includes(slotOf(p)!))
  const right = sorted.filter((p) => !LEFT.includes(slotOf(p)!))

  const tile = (p: Item) => {
    const isLocked = locked.includes(p.id)
    const name = displayName(p)
    const content = (
      <>
        <ItemImage id={p.id} kind="thumb" blob={p.thumb} alt="" />
        {isLocked && (
          <span className="piece-lock" aria-hidden="true">
            <Icon name="lock" size={14} strokeWidth={2.2} />
          </span>
        )}
      </>
    )
    return onPiece ? (
      <button
        key={p.id}
        type="button"
        className={`piece${isLocked ? ' locked' : ''}`}
        aria-label={`${name}${isLocked ? ', locked' : ''}. Tap to swap or lock`}
        onClick={() => onPiece(p)}
      >
        {content}
      </button>
    ) : (
      <div key={p.id} className="piece" role="img" aria-label={name}>
        {content}
      </div>
    )
  }

  return (
    <div className="board">
      <div className="board-col">{left.map(tile)}</div>
      <div className="board-col side">
        {right.map(tile)}
        {onAdd && (
          <button type="button" className="piece add" onClick={onAdd}>
            <Icon name="plus" size={20} />
            Add
          </button>
        )}
      </div>
    </div>
  )
}

/** A small 2 × 2 collage of an outfit, for Favourites cards. */
export function OutfitCollage({ pieces }: { pieces: Item[] }) {
  const shown = sortPieces(pieces).slice(0, 4)
  return (
    <div className={`collage n${shown.length}`} aria-hidden="true">
      {shown.map((p) => (
        <ItemImage key={p.id} id={p.id} kind="thumb" blob={p.thumb} />
      ))}
    </div>
  )
}
