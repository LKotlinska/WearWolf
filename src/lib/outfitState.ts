// The outfit on screen and the Create settings, kept outside React so they
// survive moving between screens. Actions here read and write the database.

import { db, outfitName, type Item, type SavedOutfit } from './db'
import { DEFAULT_SETTINGS, generate, outfitKey, scoreOutfit, sortPieces, type OutfitSettings } from './outfit'
import { createStore, useStore } from './stores'

// Settings, remembered between visits

const SETTINGS_KEY = 'fash:outfitSettings'

function loadSettings(): OutfitSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS
  } catch {
    return DEFAULT_SETTINGS
  }
}

const settingsStore = createStore<OutfitSettings>(loadSettings())

export function useOutfitSettings(): [OutfitSettings, (patch: Partial<OutfitSettings>) => void] {
  const [settings] = useStore(settingsStore)
  return [settings, setOutfitSettings]
}

export function setOutfitSettings(patch: Partial<OutfitSettings>) {
  settingsStore.set((s) => {
    const next = { ...s, ...patch }
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next))
    return next
  })
}

// The outfit on the result screen

interface WornUndo {
  id: string
  wornCount: number
  lastWorn: number | null
}

export interface CurrentOutfit {
  settings: OutfitSettings
  itemIds: string[]
  locked: string[]
  title: string
  reason: string
  score: number
  /** Set once saved to Favourites. */
  savedId: string | null
  /** Set after "Worn today", so it can be undone. */
  wornUndo: { items: WornUndo[]; saved: WornUndo | null } | null
  vote: 1 | -1 | null
}

const currentStore = createStore<CurrentOutfit | null>(null)
export const useCurrentOutfit = () => useStore(currentStore)[0]

function patchCurrent(patch: Partial<CurrentOutfit>) {
  currentStore.set((c) => (c ? { ...c, ...patch } : c))
}

async function votes() {
  const all = await db.votes.toArray()
  return {
    liked: new Set(all.filter((v) => v.vote === 1).map((v) => v.key)),
    disliked: new Set(all.filter((v) => v.vote === -1).map((v) => v.key)),
  }
}

async function savedIdFor(itemIds: string[]): Promise<string | null> {
  const key = outfitKey(itemIds)
  const saved = await db.outfits.toArray()
  return saved.find((o) => outfitKey(o.itemIds) === key)?.id ?? null
}

/**
 * Make a new outfit. Locked pieces (and the starting piece) stay; the outfit
 * on screen is avoided, so each tap gives something new. Returns an error
 * message when the wardrobe can't make an outfit with these settings.
 */
export async function createOutfit(settings: OutfitSettings, locked: string[] = []): Promise<string | null> {
  const items = await db.items.toArray()
  const byId = new Map(items.map((i) => [i.id, i]))
  const fixedIds = [...new Set([...locked, ...(settings.startId ? [settings.startId] : [])])]
  const fixed = fixedIds.flatMap((id) => byId.get(id) ?? [])
  const current = currentStore.get()
  const { liked, disliked } = await votes()

  const result = generate(items, settings, {
    fixed,
    liked,
    disliked,
    avoid: current ? new Set([outfitKey(current.itemIds)]) : undefined,
  })
  if (!result.ok) return result.message

  const itemIds = result.outfit.pieces.map((p) => p.id)
  const vote = (await db.votes.get(outfitKey(itemIds)))?.vote ?? null
  currentStore.set({
    settings,
    itemIds,
    locked: fixed.map((f) => f.id),
    title: result.outfit.title,
    reason: result.outfit.reason,
    score: result.outfit.score,
    savedId: await savedIdFor(itemIds),
    wornUndo: null,
    vote,
  })
  return null
}

/** Open a saved outfit on the result screen with every piece locked, ready to change. */
export function openSaved(outfit: SavedOutfit, items: Item[]) {
  const ids = outfit.itemIds.filter((id) => items.some((i) => i.id === id))
  currentStore.set({
    settings: {
      ...settingsStore.get(),
      weather: (outfit.weather ?? null) as OutfitSettings['weather'],
      occasion: outfit.occasion,
      style: outfit.style,
      startId: null,
    },
    itemIds: ids,
    locked: ids,
    title: outfitName(outfit),
    reason: outfit.reason,
    score: 0,
    savedId: outfit.id,
    wornUndo: null,
    vote: null,
  })
}

async function rescore(itemIds: string[], extra: Partial<CurrentOutfit> = {}) {
  const c = currentStore.get()
  if (!c) return
  const pieces = (await db.items.bulkGet(itemIds)).filter((i): i is Item => !!i)
  const scored = scoreOutfit(pieces, { settings: c.settings })
  const ids = sortPieces(pieces).map((p) => p.id)
  patchCurrent({
    itemIds: ids,
    title: scored.title,
    reason: scored.reason,
    score: scored.score,
    savedId: await savedIdFor(ids),
    wornUndo: null,
    vote: (await db.votes.get(outfitKey(ids)))?.vote ?? null,
    ...extra,
  })
}

/** Put another piece in place of one; the new piece is locked so shuffling keeps it. */
export async function swapPiece(oldId: string, newId: string) {
  const c = currentStore.get()
  if (!c) return
  const ids = c.itemIds.map((id) => (id === oldId ? newId : id))
  await rescore(ids, { locked: [...c.locked.filter((id) => id !== oldId), newId] })
}

/** Add a layer, shoes or an accessory; it is locked so shuffling keeps it. */
export async function addPiece(id: string) {
  const c = currentStore.get()
  if (!c || c.itemIds.includes(id)) return
  await rescore([...c.itemIds, id], { locked: [...c.locked, id] })
}

export async function removePiece(id: string) {
  const c = currentStore.get()
  if (!c) return
  await rescore(
    c.itemIds.filter((i) => i !== id),
    { locked: c.locked.filter((i) => i !== id) },
  )
}

export function toggleLock(id: string) {
  const c = currentStore.get()
  if (!c) return
  patchCurrent({ locked: c.locked.includes(id) ? c.locked.filter((i) => i !== id) : [...c.locked, id] })
}

/** Save to Favourites, or remove it again. */
export async function toggleSaved(): Promise<boolean> {
  const c = currentStore.get()
  if (!c) return false
  if (c.savedId) {
    await db.outfits.delete(c.savedId)
    patchCurrent({ savedId: null })
    return false
  }
  const outfit: SavedOutfit = {
    id: crypto.randomUUID(),
    createdAt: Date.now(),
    itemIds: c.itemIds,
    title: c.title,
    reason: c.reason,
    weather: c.settings.weather,
    occasion: c.settings.occasion,
    style: c.settings.style,
    wornCount: 0,
    lastWorn: null,
  }
  await db.outfits.add(outfit)
  patchCurrent({ savedId: outfit.id })
  return true
}

/** Mark every piece (and the saved outfit, if any) as worn today; tap again to undo. */
export async function toggleWorn(): Promise<boolean> {
  const c = currentStore.get()
  if (!c) return false
  if (c.wornUndo) {
    await db.transaction('rw', db.items, db.outfits, async () => {
      for (const u of c.wornUndo!.items) await db.items.update(u.id, { wornCount: u.wornCount, lastWorn: u.lastWorn })
      const saved = c.wornUndo!.saved
      if (saved) await db.outfits.update(saved.id, { wornCount: saved.wornCount, lastWorn: saved.lastWorn })
    })
    patchCurrent({ wornUndo: null })
    return false
  }
  const items = await wearItems(c.itemIds)
  const saved = c.savedId ? await wearSaved(c.savedId) : null
  patchCurrent({ wornUndo: { items, saved } })
  return true
}

/** Count a wear for each item. Returns what it was before, for undo. */
export async function wearItems(ids: string[]): Promise<WornUndo[]> {
  const now = Date.now()
  const items = (await db.items.bulkGet(ids)).filter((i): i is Item => !!i)
  const undo = items.map((i) => ({ id: i.id, wornCount: i.wornCount, lastWorn: i.lastWorn }))
  await db.items.bulkPut(items.map((i) => ({ ...i, wornCount: i.wornCount + 1, lastWorn: now })))
  return undo
}

/** Count a wear for a saved outfit. Returns what it was before, for undo. */
export async function wearSaved(id: string): Promise<WornUndo | null> {
  const o = await db.outfits.get(id)
  if (!o) return null
  await db.outfits.update(id, { wornCount: o.wornCount + 1, lastWorn: Date.now() })
  return { id, wornCount: o.wornCount, lastWorn: o.lastWorn }
}

/** Thumbs up or down for this combination. Down means it is never suggested again. */
export async function setVote(vote: 1 | -1 | null) {
  const c = currentStore.get()
  if (!c) return
  const key = outfitKey(c.itemIds)
  if (vote === null) await db.votes.delete(key)
  else await db.votes.put({ key, vote, createdAt: Date.now() })
  patchCurrent({ vote })
}
