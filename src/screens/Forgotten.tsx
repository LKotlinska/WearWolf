import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { EmptyState, ItemImage } from '../components/ui'
import { db, displayName, type Item } from '../lib/db'
import { daysUnworn, forgotten, slotOf, unwornText } from '../lib/outfit'
import { setOutfitSettings } from '../lib/outfitState'

function unwornLine(item: Item, now: number): string {
  const days = daysUnworn(item, now)
  return item.lastWorn ? `Not worn in ${unwornText(days)}` : `Never worn · added ${unwornText(days)} ago`
}

export function Forgotten() {
  const result = useLiveQuery(async () => {
    const now = Date.now()
    return { list: forgotten(await db.items.toArray(), now), now }
  }, [])
  const navigate = useNavigate()

  if (!result) return null
  const { list, now } = result

  return (
    <main className="screen no-nav">
      <div className="top-bar">
        <Link to="/" className="icon-btn" aria-label="Back to wardrobe">
          <Icon name="back" />
        </Link>
        <div className="title-block">
          <h1 className="item-title">Forgotten items</h1>
          {list.length > 0 && (
            <p className="subtitle">
              {list.length} not worn in 2 months · oldest first
            </p>
          )}
        </div>
        <span className="icon-btn" aria-hidden="true" />
      </div>

      {list.length === 0 ? (
        <EmptyState icon="check" title="Nothing forgotten">
          <p>Everything has been worn in the last 2 months. Clothes show up here once they haven’t been.</p>
        </EmptyState>
      ) : (
        <ul className="forgotten-list">
          {list.map((item) => (
            <li key={item.id} className="forgotten-row">
              <Link to={`/item/${item.id}`} className="forgotten-item">
                <span className="option-thumb">
                  <ItemImage id={item.id} kind="thumb" blob={item.thumb} />
                </span>
                <span className="option-text">
                  <strong>{displayName(item)}</strong>
                  <span className="hint">{unwornLine(item, now)}</span>
                </span>
              </Link>
              {slotOf(item) && (
                <button
                  type="button"
                  className="btn small"
                  onClick={() => {
                    setOutfitSettings({ startId: item.id })
                    navigate('/create')
                  }}
                >
                  Build around this
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
