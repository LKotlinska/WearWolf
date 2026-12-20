import { displayName, type Item } from './db'
import { familyOf, subtypesOf, WARMTH } from './tags'

export const FILTER_GROUPS = ['Type', 'Kind', 'Colour', 'Style', 'Occasion', 'Warmth', 'Fabric', 'Pattern'] as const
export type FilterGroup = (typeof FILTER_GROUPS)[number]
export type Filters = Partial<Record<FilterGroup, string[]>>

function values(item: Item, group: FilterGroup): string[] {
  switch (group) {
    case 'Type':
      return item.type ? [item.type] : []
    case 'Kind':
      return item.subtype ? [item.subtype] : []
    case 'Colour':
      // A shade also counts as its family: filtering on Blue finds navy too.
      return [...new Set([...item.colours, ...item.colours.map(familyOf)])]
    case 'Style':
      return item.styles
    case 'Occasion':
      // Items without an occasion count as everyday.
      return item.occasions.length ? item.occasions : ['Everyday']
    case 'Warmth':
      // Items without warmth suit any weather.
      return item.warmth.length ? item.warmth : [...WARMTH]
    case 'Fabric':
      return item.fabrics
    case 'Pattern':
      return item.pattern ? [item.pattern] : ['Plain']
  }
}

/** Options within a group are OR-ed; groups are AND-ed. */
export function matches(item: Item, filters: Filters, search = ''): boolean {
  for (const group of FILTER_GROUPS) {
    const wanted = filters[group]
    if (!wanted?.length) continue
    const have = values(item, group)
    if (!wanted.some((w) => have.includes(w))) return false
  }
  const q = search.trim().toLowerCase()
  if (q) {
    const haystack = [displayName(item), item.type, ...FILTER_GROUPS.flatMap((g) => values(item, g)), ...item.finishes]
      .join(' ')
      .toLowerCase()
    if (!q.split(/\s+/).every((word) => haystack.includes(word))) return false
  }
  return true
}

export function activeFilters(filters: Filters): { group: FilterGroup; value: string }[] {
  return FILTER_GROUPS.flatMap((group) => (filters[group] ?? []).map((value) => ({ group, value })))
}

export function toggleFilter(filters: Filters, group: FilterGroup, value: string): Filters {
  const current = filters[group] ?? []
  const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value]
  return withValidKinds({ ...filters, [group]: next })
}

/** Kinds of the picked types, in order. Kinds are offered only once a type with kinds is picked. */
export function kindOptions(filters: Filters): string[] {
  return [...new Set((filters.Type ?? []).flatMap(subtypesOf))]
}

/** Drop picked kinds that belong to none of the picked types, such as after a type is unpicked. */
export function withValidKinds(filters: Filters): Filters {
  if (!filters.Kind?.length) return filters
  const valid = kindOptions(filters)
  return { ...filters, Kind: filters.Kind.filter((k) => valid.includes(k)) }
}
