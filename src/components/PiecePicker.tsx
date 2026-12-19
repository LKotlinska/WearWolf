import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db, displayName, type Item } from '../lib/db'
import { matches } from '../lib/filter'
import { slotOf } from '../lib/outfit'
import { Icon } from './Icon'
import { ItemImage, Sheet } from './ui'

/** Pick one item to build an outfit around. */
export function PiecePicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (item: Item) => void }) {
  const [search, setSearch] = useState('')
  const items = useLiveQuery(() => db.items.orderBy('createdAt').reverse().toArray(), [])
  const usable = (items ?? []).filter((i) => slotOf(i) && matches(i, {}, search))

  return (
    <Sheet open={open} title="Pick a piece" onClose={onClose}>
      <label className="search">
        <Icon name="search" size={20} />
        <input type="search" placeholder="Search, for example red sweater" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search clothes" />
      </label>
      {usable.length ? (
        <div className="grid">
          {usable.map((i) => (
            <button key={i.id} type="button" className="tile" aria-label={displayName(i)} onClick={() => onPick(i)}>
              <ItemImage id={i.id} kind="thumb" blob={i.thumb} />
            </button>
          ))}
        </div>
      ) : (
        <p className="hint">{search ? 'Nothing matches that search.' : 'Add and tag some clothes first.'}</p>
      )}
    </Sheet>
  )
}
