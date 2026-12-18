import { ChipGroup, Sheet } from '../components/ui'
import type { Item } from '../lib/db'
import { FILTER_GROUPS, matches, type FilterGroup, type Filters } from '../lib/filter'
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
  const types = useTagOptions('Type')
  const styles = useTagOptions('Style')
  const fabrics = useTagOptions('Fabric')
  const options: Record<FilterGroup, readonly string[]> = {
    Type: types,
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
      {FILTER_GROUPS.map((group) => (
        <ChipGroup
          key={group}
          legend={group}
          options={options[group]}
          selected={filters[group] ?? []}
          swatches={group === 'Colour'}
          onChange={(next) => onChange({ ...filters, [group]: next })}
        />
      ))}
    </Sheet>
  )
}
