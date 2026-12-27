import { db, type Item } from './db'
import { subtypesOf } from './tags'

const union = (a: string[], b: string[]) => [...new Set([...a, ...b])]

export interface BulkTags {
  /** Replaces each item's colours when given. */
  colours?: string[]
  type: string[]
  /** A kind of the picked type. Picking another type without one clears each item's old kind. */
  subtype?: string
  styles: string[]
  warmth: string[]
  occasions: string[]
  fabrics?: string[]
  finishes?: string[]
  /** Replaces each item's pattern when given. */
  pattern?: string | null
  /** Replace each item's switch when given; null or missing keeps it. */
  uncomfortable?: boolean | null
  rainFriendly?: boolean | null
}

function typeAndKind(item: Item, tags: BulkTags): Pick<Item, 'type' | 'subtype'> {
  const type = tags.type[0] ?? item.type
  if (tags.subtype && subtypesOf(type).includes(tags.subtype)) return { type, subtype: tags.subtype }
  // Same type: keep its kind. Another type: the old kind no longer fits.
  return { type, subtype: type === item.type ? (item.subtype ?? '') : '' }
}

/**
 * Apply tags to several items: type, kind, colours, pattern and switches replace when given;
 * the lists (styles, warmth, occasions, fabrics, finishes) are added to what each item has.
 * Writes whole items with bulkPut: Dexie's live-query cache did not pick up
 * update() calls made inside a transaction, which left the wardrobe grid stale.
 */
export async function applyTags(ids: string[], tags: BulkTags) {
  await db.transaction('rw', db.items, async () => {
    const items = (await db.items.bulkGet(ids)).filter((i) => i !== undefined)
    const now = Date.now()
    await db.items.bulkPut(
      items.map((item) => ({
        ...item,
        ...typeAndKind(item, tags),
        colours: tags.colours?.length ? tags.colours : item.colours,
        styles: union(item.styles, tags.styles),
        warmth: union(item.warmth, tags.warmth),
        occasions: union(item.occasions, tags.occasions),
        fabrics: union(item.fabrics, tags.fabrics ?? []),
        finishes: union(item.finishes, tags.finishes ?? []),
        pattern: tags.pattern ?? item.pattern,
        uncomfortable: tags.uncomfortable ?? item.uncomfortable,
        rainFriendly: tags.rainFriendly ?? item.rainFriendly,
        updatedAt: now,
      })),
    )
  })
}
