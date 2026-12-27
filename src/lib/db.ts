import Dexie, { type EntityTable } from 'dexie'
import { categoryNoun, migrateStyles, migrateType, STYLES, subtypeNoun, type Section } from './tags'

export interface Item {
  id: string
  createdAt: number
  updatedAt: number
  /** Resized photo, about 1200 px on the long side. */
  photo: Blob
  /** Square-ish thumbnail for grids, about 360 px. */
  thumb: Blob
  /** The uncropped photo, kept once the photo is cropped so it can be cropped again. */
  original?: Blob
  /** The crop, as fractions of the original. */
  crop?: { x: number; y: number; w: number; h: number }
  name: string
  /** The category, such as Jeans (see CATEGORIES). Empty: not tagged yet. */
  type: string
  /** An optional sub-category, such as Wide leg for Jeans. Empty or missing: none. */
  subtype?: string
  /** Main colour first, then up to two accents. */
  colours: string[]
  /** Colours detected from the photo, kept so the user can compare. */
  detectedColours: string[]
  styles: string[]
  occasions: string[]
  warmth: string[]
  fabrics: string[]
  pattern: string
  finishes: string[]
  uncomfortable: boolean
  rainFriendly: boolean
  inLaundry: boolean
  wornCount: number
  lastWorn: number | null
}

export interface CustomTag {
  id?: number
  group: string
  label: string
  /** For a custom category: the section it shows in. Missing: Clothing. */
  section?: Section
}

export interface SavedOutfit {
  id: string
  createdAt: number
  itemIds: string[]
  /** A short phrase, such as "Red accent on black". */
  title: string
  /** The user's own name for the outfit. Empty or missing: the title is shown. */
  name?: string
  reason: string
  /** null when no weather was picked. */
  weather: string | null
  occasion: string | null
  style: string | null
  wornCount: number
  lastWorn: number | null
}

/** Thumbs up or down for one combination of pieces, keyed by outfitKey(). */
export interface Vote {
  key: string
  vote: 1 | -1
  createdAt: number
}

export class WardrobeDB extends Dexie {
  items!: EntityTable<Item, 'id'>
  customTags!: EntityTable<CustomTag, 'id'>
  outfits!: EntityTable<SavedOutfit, 'id'>
  votes!: EntityTable<Vote, 'key'>

  constructor(name = 'wardrobe') {
    super(name)
    this.version(1).stores({
      items: 'id, createdAt, type',
      customTags: '++id, group, &[group+label]',
    })
    // v2: the style list was replaced. Rename old styles; keep the rest as the user's own tags.
    this.version(2)
      .stores({})
      .upgrade(async (tx) => {
        const styles = new Set<string>()
        await tx
          .table<Item, string>('items')
          .toCollection()
          .modify((item) => {
            item.styles = migrateStyles(item.styles)
            item.styles.forEach((s) => styles.add(s))
          })
        await addMissingStyleTags(tx.table('customTags') as EntityTable<CustomTag, 'id'>, styles)
      })
    // v3: saved outfits and thumbs up or down.
    this.version(3).stores({
      outfits: 'id, createdAt',
      votes: 'key',
    })
    // v4: types can have kinds; Boots became Shoes → Boots.
    this.version(4)
      .stores({})
      .upgrade(async (tx) => {
        await tx
          .table<Item, string>('items')
          .where('type')
          .equals('Boots')
          .modify((item) => {
            Object.assign(item, migrateType(item))
          })
      })
    // v5: flat types became categories in three sections, with sub-categories.
    this.version(5)
      .stores({})
      .upgrade(async (tx) => {
        await tx
          .table<Item, string>('items')
          .toCollection()
          .modify((item) => {
            Object.assign(item, migrateType(item))
          })
      })
  }
}

/** Make sure every style in use is either built in or one of the user's own tags. */
export async function addMissingStyleTags(table: EntityTable<CustomTag, 'id'>, used: Iterable<string>): Promise<void> {
  for (const label of used) {
    if ((STYLES as readonly string[]).includes(label)) continue
    if (!(await table.where({ group: 'Style', label }).count())) await table.add({ group: 'Style', label })
  }
}

export const db = new WardrobeDB()

export function newItem(photo: Blob, thumb: Blob, detectedColours: string[]): Item {
  const now = Date.now()
  return {
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
    photo,
    thumb,
    name: '',
    type: '',
    subtype: '',
    colours: detectedColours.slice(0, 3),
    detectedColours,
    styles: [],
    occasions: [],
    warmth: [],
    fabrics: [],
    pattern: 'Plain',
    finishes: [],
    uncomfortable: false,
    rainFriendly: false,
    inLaundry: false,
    wornCount: 0,
    lastWorn: null,
  }
}

/** Required tags still missing; an item with none missing is "tagged". */
/** Tags an item needs before it is used in outfits. Warmth is optional: none means any weather. */
export function missingTags(item: Pick<Item, 'type' | 'colours' | 'styles'>): string[] {
  const missing: string[] = []
  if (!item.type) missing.push('category')
  if (item.colours.length === 0) missing.push('colour')
  if (item.styles.length === 0) missing.push('style')
  return missing
}

export function isTagged(item: Item): boolean {
  return missingTags(item).length === 0
}

export function displayName(item: Pick<Item, 'name' | 'type' | 'colours' | 'subtype'>): string {
  if (item.name.trim()) return item.name.trim()
  const colour = item.colours[0]
  const type = subtypeNoun(item.type, item.subtype) ?? (item.type ? categoryNoun(item.type) : 'item')
  if (!colour) return item.type || 'Untagged item'
  return `${colour} ${type}`
}

/** What a saved outfit is called: the user's name for it, else its generated title. */
export function outfitName(outfit: Pick<SavedOutfit, 'name' | 'title'>): string {
  return outfit.name?.trim() || outfit.title
}

/** Ask the browser not to evict our data when storage is low. */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true
    return (await navigator.storage?.persist?.()) ?? false
  } catch {
    return false
  }
}
