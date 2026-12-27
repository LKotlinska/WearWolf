import { addMissingStyleTags, db, type CustomTag, type Item, type SavedOutfit, type Vote } from './db'
import { migrateStyles, migrateType } from './tags'

const FORMAT = 'fash-wardrobe-backup'
// v2 adds saved outfits and votes; v3 the uncropped original of cropped photos; v4 kinds (subtype),
// with Boots moved to Shoes → Boots; v5 categories in sections, and a section for custom categories.
// Older files still restore.
const VERSION = 5

interface EncodedBlob {
  type: string
  data: string
}

type SerializedItem = Omit<Item, 'photo' | 'thumb' | 'original'> & { photo: EncodedBlob; thumb: EncodedBlob; original?: EncodedBlob }

interface BackupFile {
  format: typeof FORMAT
  version: number
  exportedAt: string
  items: SerializedItem[]
  customTags: Omit<CustomTag, 'id'>[]
  outfits?: SavedOutfit[]
  votes?: Vote[]
}

async function blobToBase64(blob: Blob): Promise<EncodedBlob> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return { type: blob.type, data: btoa(binary) }
}

function base64ToBlob({ type, data }: EncodedBlob): Blob {
  const binary = atob(data)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type })
}

/**
 * The whole wardrobe as one JSON file. Items are serialised one at a time and
 * joined as Blob parts, so a large wardrobe never becomes one giant string.
 */
export async function createBackup(): Promise<Blob> {
  const parts: BlobPart[] = []
  const tags = (await db.customTags.toArray()).map(({ group, label, section }) => ({ group, label, ...(section ? { section } : {}) }))
  const head = {
    format: FORMAT,
    version: VERSION,
    exportedAt: new Date().toISOString(),
    customTags: tags,
    outfits: await db.outfits.toArray(),
    votes: await db.votes.toArray(),
  }
  parts.push(JSON.stringify(head).slice(0, -1) + ',"items":[')
  let first = true
  // Load one item at a time to keep memory low on a phone.
  const ids = await db.items.orderBy('createdAt').primaryKeys()
  for (const id of ids) {
    const item = await db.items.get(id)
    if (!item) continue
    const serialized: SerializedItem = {
      ...item,
      photo: await blobToBase64(item.photo),
      thumb: await blobToBase64(item.thumb),
      original: item.original ? await blobToBase64(item.original) : undefined,
    }
    parts.push((first ? '' : ',') + JSON.stringify(serialized))
    first = false
  }
  parts.push(']}')
  return new Blob(parts, { type: 'application/json' })
}

export function backupFileName(date = new Date()): string {
  return `wearwolf-backup-${date.toISOString().slice(0, 10)}.json`
}

export interface RestoreResult {
  added: number
  updated: number
}

/** Restore a backup. Items with the same id are replaced; other items on the phone are kept. */
export async function restoreBackup(file: Blob): Promise<RestoreResult> {
  let parsed: BackupFile
  try {
    parsed = JSON.parse(await file.text())
  } catch {
    throw new Error('This file is not a wardrobe backup.')
  }
  if (parsed?.format !== FORMAT || !Array.isArray(parsed.items)) {
    throw new Error('This file is not a wardrobe backup.')
  }
  if (parsed.version > VERSION) {
    throw new Error('This backup was made by a newer version of the app. Update the app first.')
  }

  const items: Item[] = parsed.items.map((s) => (parsed.version < 5 ? migrateType(s) : s)).map((s) => ({
    ...s,
    styles: migrateStyles(s.styles ?? []),
    photo: base64ToBlob(s.photo),
    thumb: base64ToBlob(s.thumb),
    original: s.original ? base64ToBlob(s.original) : undefined,
  }))
  const existing = new Set(await db.items.toCollection().primaryKeys())
  const updated = items.filter((i) => existing.has(i.id)).length

  await db.transaction('rw', [db.items, db.customTags, db.outfits, db.votes], async () => {
    await db.items.bulkPut(items)
    await db.outfits.bulkPut(parsed.outfits ?? [])
    await db.votes.bulkPut(parsed.votes ?? [])
    for (const tag of parsed.customTags ?? []) {
      const exists = await db.customTags.where({ group: tag.group, label: tag.label }).count()
      if (!exists) await db.customTags.add({ group: tag.group, label: tag.label, ...(tag.section ? { section: tag.section } : {}) })
    }
    await addMissingStyleTags(db.customTags, new Set(items.flatMap((i) => i.styles)))
  })
  return { added: items.length - updated, updated }
}

const LAST_BACKUP_KEY = 'fash:lastBackup'

export function getLastBackup(): Date | null {
  const v = localStorage.getItem(LAST_BACKUP_KEY)
  return v ? new Date(v) : null
}

export function setLastBackup(date = new Date()): void {
  localStorage.setItem(LAST_BACKUP_KEY, date.toISOString())
}
