import { CategoryFilter } from '../components/CategoryPicker'
import { ChipGroup, Sheet } from '../components/ui'
import type { Item } from '../lib/db'
import { FILTER_GROUPS, matches, withValidKinds, type FilterGroup, type Filters } from '../lib/filter'
import { useTagOptions } from '../lib/stores'
import { COLOUR_NAMES, OCCASIONS, PATTERNS, WARMTH } from '../lib/tags'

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
  const styles = useTagOptions('Style')
  const fabrics = useTagOptions('Fabric')
  const options: Record<Exclude<FilterGroup, 'Type' | 'Kind'>, readonly string[]> = {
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
        group === 'Kind' ? null : group === 'Type' ? (
          <CategoryFilter
            key={group}
            types={filters.Type ?? []}
            kinds={filters.Kind ?? []}
            onChange={(Type, Kind) => onChange(withValidKinds({ ...filters, Type, Kind }))}
          />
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
