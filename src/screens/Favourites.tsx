import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { OutfitCollage } from '../components/OutfitBoard'
import { BottomNav, EmptyState } from '../components/ui'
import { db, outfitName, type Item, type SavedOutfit } from '../lib/db'
import { WEATHERS } from '../lib/outfit'

function outfitMeta(o: SavedOutfit): string {
  return [o.weather, o.style ?? o.occasion].filter(Boolean).join(' · ')
}

export function Favourites() {
  const outfits = useLiveQuery(() => db.outfits.orderBy('createdAt').reverse().toArray(), [])
  const items = useLiveQuery(() => db.items.toArray(), [])
  const [filter, setFilter] = useState<string | null>(null)

  if (!outfits || !items) return null
  const byId = new Map(items.map((i) => [i.id, i]))
  const pieces = (o: SavedOutfit) => o.itemIds.flatMap((id) => byId.get(id) ?? []) as Item[]

  // Filter by any weather or style that saved outfits use.
  const weathers = WEATHERS.filter((w) => outfits.some((o) => o.weather === w))
  const styles = [...new Set(outfits.flatMap((o) => (o.style ? [o.style] : [])))].sort()
  const options = [...weathers, ...styles]
  const shown = filter ? outfits.filter((o) => o.weather === filter || o.style === filter) : outfits

  return (
    <>
      <main className="screen">
        <div className="top-bar">
          <div className="title-block">
            <h1>Favourites</h1>
            {outfits.length > 0 && (
              <p className="subtitle">
                {shown.length} saved {shown.length === 1 ? 'outfit' : 'outfits'}
              </p>
            )}
          </div>
        </div>

        {outfits.length === 0 ? (
          <EmptyState icon="heart" title="No favourites yet">
            Tap the heart on an outfit you like to keep it here.
            <Link to="/create" className="btn primary">
              Create an outfit
            </Link>
          </EmptyState>
        ) : (
          <>
            {options.length > 1 && (
              <div className="chips scroll-row" role="group" aria-label="Filter favourites">
                <button type="button" className="chip" aria-pressed={!filter} onClick={() => setFilter(null)}>
                  All
                </button>
                {options.map((o) => (
                  <button key={o} type="button" className="chip" aria-pressed={filter === o} onClick={() => setFilter(filter === o ? null : o)}>
                    {o}
                  </button>
                ))}
              </div>
            )}
            <div className="outfit-grid">
              {shown.map((o) => (
                <Link key={o.id} to={`/outfit/${o.id}`} className="outfit-card" aria-label={`${outfitName(o)}, ${outfitMeta(o)}`}>
                  <OutfitCollage pieces={pieces(o)} />
                  <span className="outfit-card-text">
                    <strong>{outfitName(o)}</strong>
                    <span className="hint">{outfitMeta(o)}</span>
                  </span>
                </Link>
              ))}
            </div>
          </>
        )}
      </main>
      <BottomNav />
    </>
  )
}
