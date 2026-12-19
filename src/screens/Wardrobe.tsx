import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ItemImage, BottomNav, EmptyState } from '../components/ui'
import { Icon } from '../components/Icon'
import { db, displayName, isTagged } from '../lib/db'
import { activeFilters, matches, toggleFilter } from '../lib/filter'
import { forgotten } from '../lib/outfit'
import { useWardrobeFilters } from '../lib/stores'
import { FilterSheet } from './FilterSheet'

export function Wardrobe() {
  const items = useLiveQuery(() => db.items.orderBy('createdAt').reverse().toArray(), [])
  const [{ filters, search }, setState] = useWardrobeFilters()
  const [sheetOpen, setSheetOpen] = useState(false)

  const shown = useMemo(() => (items ?? []).filter((i) => matches(i, filters, search)), [items, filters, search])
  const toTag = useMemo(() => (items ?? []).filter((i) => !isTagged(i)).length, [items])
  const forgottenCount = useMemo(() => forgotten(items ?? []).length, [items])
  const active = activeFilters(filters)

  if (!items) return null

  return (
    <>
      <main className="screen">
        <div className="top-bar">
          <div className="title-block">
            <h1>Wardrobe</h1>
            <p className="subtitle">
              {items.length} {items.length === 1 ? 'item' : 'items'}
            </p>
          </div>
          {toTag > 0 && (
            <Link to="/to-tag" className="pill-link">
              <span className="dot" />
              To tag · {toTag}
            </Link>
          )}
          <Link to="/settings" className="icon-btn" aria-label="Settings">
            <Icon name="settings" />
          </Link>
        </div>

        {items.length === 0 ? (
          <EmptyState icon="hanger" title="No clothes yet">
            <p>Add photos of your clothes. You can pick many at once from your gallery and tag them later.</p>
            <Link to="/add" className="btn primary">
              <Icon name="plus" size={20} />
              Add photos
            </Link>
          </EmptyState>
        ) : (
          <>
            <div className="row">
              <label className="search">
                <Icon name="search" size={20} />
                <input
                  type="search"
                  aria-label="Search wardrobe"
                  placeholder="Search"
                  value={search}
                  onChange={(e) => setState((s) => ({ ...s, search: e.target.value }))}
                />
              </label>
              <button type="button" className="filter-btn" onClick={() => setSheetOpen(true)}>
                <Icon name="filter" size={18} />
                Filter
                {active.length > 0 && <span className="count-badge">{active.length}</span>}
              </button>
            </div>

            {active.length > 0 && (
              <div className="chips">
                {active.map(({ group, value }) => (
                  <button
                    key={group + value}
                    type="button"
                    className="active-filter"
                    aria-label={`Remove filter ${value}`}
                    onClick={() => setState((s) => ({ ...s, filters: toggleFilter(s.filters, group, value) }))}
                  >
                    {value}
                    <Icon name="close" size={16} strokeWidth={2} />
                  </button>
                ))}
              </div>
            )}

            {forgottenCount > 0 && active.length === 0 && !search && (
              <Link to="/forgotten" className="banner link-banner">
                <span>
                  <strong>{forgottenCount}</strong> {forgottenCount === 1 ? 'item' : 'items'} not worn in 2 months
                </span>
                <Icon name="chevronRight" size={18} />
              </Link>
            )}

            {shown.length === 0 ? (
              <EmptyState icon="search" title="No items match">
                <p>Nothing fits {active.map((a) => a.value).join(' and ') || `“${search}”`}. Remove a filter to see more.</p>
                <button type="button" className="btn" onClick={() => setState({ filters: {}, search: '' })}>
                  Reset
                </button>
              </EmptyState>
            ) : (
              <div className="grid">
                {shown.map((item) => (
                  <Link key={item.id} to={`/item/${item.id}`} className="tile" aria-label={displayName(item)}>
                    <ItemImage id={item.id} kind="thumb" blob={item.thumb} />
                    {item.inLaundry ? <span className="badge">Laundry</span> : !isTagged(item) && <span className="badge">To tag</span>}
                  </Link>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {items.length > 0 && (
        <Link to="/add" className="fab">
          <Icon name="plus" size={20} strokeWidth={2} />
          Add
        </Link>
      )}
      <BottomNav />
      <FilterSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        items={items}
        filters={filters}
        search={search}
        onChange={(f) => setState((s) => ({ ...s, filters: f }))}
      />
    </>
  )
}
