import { ChipGroup, Sheet } from '../components/ui'
import type { Item } from '../lib/db'
import { FILTER_GROUPS, kindOptions, matches, withValidKinds, type FilterGroup, type Filters } from '../lib/filter'
import { useTagOptions } from '../lib/stores'
import { COLOUR_NAMES, OCCASIONS, PATTERNS, subtypesOf, WARMTH } from '../lib/tags'

/** One group of kinds per picked type that has kinds, in a box under Type. */
function KindFilters({ filters, onChange }: { filters: Filters; onChange: (f: Filters) => void }) {
  const types = (filters.Type ?? []).filter((t) => subtypesOf(t).length)
  if (!types.length) return null
  const picked = filters.Kind ?? []
  return (
    <div className="kind-box">
      {types.map((type) => {
        const kinds = subtypesOf(type)
        return (
          <ChipGroup
            key={type}
            legend={`Kind of ${type.toLowerCase()}`}
            options={kinds}
            selected={picked.filter((k) => kinds.includes(k))}
            collapseAfter={0}
            onChange={(next) => onChange({ ...filters, Kind: [...picked.filter((k) => !kinds.includes(k)), ...next] })}
          />
        )
      })}
    </div>
  )
}

export function FilterSheet({
  open,
  onClose,
  items,
  filters,
  search,
  onChange,
}: {
  open: boolean
  onClose: () => void
  items: Item[]
  filters: Filters
  search: string
  onChange: (f: Filters) => void
}) {
  const types = useTagOptions('Type')
  const styles = useTagOptions('Style')
  const fabrics = useTagOptions('Fabric')
  const options: Record<FilterGroup, readonly string[]> = {
    Type: types,
    Kind: kindOptions(filters),
    Colour: COLOUR_NAMES,
    Style: styles,
    Occasion: OCCASIONS,
    Warmth: WARMTH,
    Fabric: fabrics,
    Pattern: PATTERNS,
  }
  const count = items.filter((i) => matches(i, filters, search)).length

  return (
    <Sheet
      open={open}
      title="Filters"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={() => onChange({})}>
            Reset
          </button>
          <button type="button" className="btn primary" onClick={onClose}>
            Show {count} {count === 1 ? 'item' : 'items'}
          </button>
        </>
      }
    >
      {FILTER_GROUPS.map((group) =>
        group === 'Kind' ? (
          <KindFilters key={group} filters={filters} onChange={onChange} />
        ) : (
          <ChipGroup
            key={group}
            legend={group}
            options={options[group]}
            selected={filters[group] ?? []}
            swatches={group === 'Colour'}
            onChange={(next) => onChange(withValidKinds({ ...filters, [group]: next }))}
          />
        ),
      )}
    </Sheet>
  )
}
