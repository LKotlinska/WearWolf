import { db } from './db'

const union = (a: string[], b: string[]) => [...new Set([...a, ...b])]

export interface BulkTags {
  /** Replaces each item's colours when given. */
  colours?: string[]
  type: string[]
  styles: string[]
  warmth: string[]
  occasions: string[]
}

/**
 * Apply tags to several items: type and colours replace, the rest are added to what each item has.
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
        type: tags.type[0] ?? item.type,
        colours: tags.colours?.length ? tags.colours : item.colours,
        styles: union(item.styles, tags.styles),
        warmth: union(item.warmth, tags.warmth),
        occasions: union(item.occasions, tags.occasions),
        updatedAt: now,
      })),
    )
  })
}
