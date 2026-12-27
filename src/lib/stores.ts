import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { db, newItem, requestPersistence } from './db'
import type { Filters } from './filter'
import { processPhoto } from './images'
import { BUILT_IN, CATEGORIES, TYPES, type CustomGroup, type Section } from './tags'

/** A tiny external store, so state survives navigating between screens. */
export function createStore<T>(initial: T) {
  let state = initial
  const listeners = new Set<() => void>()
  return {
    get: () => state,
    set: (next: T | ((prev: T) => T)) => {
      state = typeof next === 'function' ? (next as (prev: T) => T)(state) : next
      listeners.forEach((l) => l())
    },
    subscribe: (l: () => void) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
  }
}

export function useStore<T>(store: ReturnType<typeof createStore<T>>): [T, typeof store.set] {
  const value = useSyncExternalStore(store.subscribe, store.get)
  return [value, store.set]
}

// Wardrobe filters and search

const filterStore = createStore<{ filters: Filters; search: string }>({ filters: {}, search: '' })
export const useWardrobeFilters = () => useStore(filterStore)

// Bulk import

export type ImportStatus = 'reading' | 'waiting' | 'processing' | 'done' | 'failed'
export interface ImportEntry {
  key: string
  name: string
  status: ImportStatus
  itemId?: string
  /** A short reason shown on a failed card. */
  error?: string
}
interface ImportState {
  entries: ImportEntry[]
  selected: string[]
}

const importStore = createStore<ImportState>({ entries: [], selected: [] })
/**
 * Each entry's photo: the picked File until its bytes are copied, then a Blob of those bytes.
 * Android only lets a page read picked files for a while, so they are copied at once.
 * A failed entry keeps its source so it can be tried again.
 */
const sources = new Map<string, Blob>()
let running = false

export const useImport = () => useStore(importStore)
/** The import as it is now, outside React. */
export const importSnapshot = () => importStore.get()

const ACTIVE: ImportStatus[] = ['reading', 'waiting', 'processing']

export function addFiles(list: FileList | File[]) {
  const picked = [...list]
  const added: ImportEntry[] = picked.map((file) => {
    const key = crypto.randomUUID()
    sources.set(key, file)
    return { key, name: file.name, status: 'reading' }
  })
  importStore.set((s) => ({ ...s, entries: [...s.entries, ...added] }))
  void requestPersistence()
  added.forEach((e) => void copySource(e.key))
}

function update(key: string, patch: Partial<ImportEntry>) {
  importStore.set((s) => ({ ...s, entries: s.entries.map((e) => (e.key === key ? { ...e, ...patch } : e)) }))
}

const exists = (key: string) => importStore.get().entries.some((e) => e.key === key)

/** Copy a picked file into memory, then queue it. */
async function copySource(key: string) {
  const source = sources.get(key)
  if (!source) return
  try {
    const copy = source instanceof File ? new Blob([await source.arrayBuffer()], { type: source.type }) : source
    if (!exists(key)) return
    sources.set(key, copy)
    update(key, { status: 'waiting', error: undefined })
    void runQueue()
  } catch {
    if (exists(key)) update(key, { status: 'failed', error: 'The phone didn’t share this file' })
  }
}

async function runQueue() {
  if (running) return
  running = true
  try {
    for (;;) {
      const next = importStore.get().entries.find((e) => e.status === 'waiting')
      if (!next) break
      update(next.key, { status: 'processing' })
      const source = sources.get(next.key)
      try {
        if (!source) throw new Error('missing')
        // One quiet retry: a busy phone sometimes fails to decode a large photo the first time.
        const { photo, thumb, colours } = await processPhoto(source).catch(() => processPhoto(source))
        const item = newItem(photo, thumb, colours)
        await db.items.add(item)
        sources.delete(next.key)
        if (exists(next.key)) update(next.key, { status: 'done', itemId: item.id })
        else await db.items.delete(item.id)
      } catch {
        if (exists(next.key)) update(next.key, { status: 'failed', error: source ? 'Not a photo this browser can open' : 'The photo is no longer available' })
      }
    }
  } finally {
    running = false
  }
}

/** Take one photo out of the import. A photo that was already added to the wardrobe stays there. */
export function removeEntry(key: string) {
  sources.delete(key)
  importStore.set((s) => ({ ...s, entries: s.entries.filter((e) => e.key !== key) }))
}

export function removeFailed() {
  const failed = importStore.get().entries.filter((e) => e.status === 'failed')
  failed.forEach((e) => sources.delete(e.key))
  importStore.set((s) => ({ ...s, entries: s.entries.filter((e) => e.status !== 'failed') }))
}

/** Try every failed photo again: copy it again if it was never read, else process it again. */
export function retryFailed() {
  for (const e of importStore.get().entries) {
    if (e.status !== 'failed') continue
    const source = sources.get(e.key)
    if (!source) continue
    if (source instanceof File) {
      update(e.key, { status: 'reading', error: undefined })
      void copySource(e.key)
    } else update(e.key, { status: 'waiting', error: undefined })
  }
  void runQueue()
}

/** Leave the import: photos still loading keep going; finished and failed ones are dropped. */
export function clearImport() {
  const keep = importStore.get().entries.filter((e) => ACTIVE.includes(e.status))
  for (const key of [...sources.keys()]) if (!keep.some((e) => e.key === key)) sources.delete(key)
  importStore.set({ entries: keep, selected: [] })
}

export function setImportSelection(selected: string[]) {
  importStore.set((s) => ({ ...s, selected }))
}

// Custom tags

export function useTagOptions(group: CustomGroup): string[] {
  const custom = useLiveQuery(() => db.customTags.where('group').equals(group).toArray(), [group])
  const extra = (custom ?? []).map((t) => t.label).sort((a, b) => a.localeCompare(b))
  return [...BUILT_IN[group], ...extra.filter((l) => !BUILT_IN[group].includes(l))]
}

export interface CategoryOption {
  label: string
  section: Section
  subs: string[]
}

/** Built-in categories, then the user's own, each in its section. Custom ones have no sub-categories. */
export function useCategoryOptions(): CategoryOption[] {
  const custom = useLiveQuery(() => db.customTags.where('group').equals('Type').toArray(), [])
  const builtIn = CATEGORIES.map((c) => ({ label: c.label, section: c.section, subs: c.subs.map((s) => s.label) }))
  const own = (custom ?? [])
    .filter((t) => !TYPES.includes(t.label))
    .sort((a, b) => a.label.localeCompare(b.label))
    .map((t) => ({ label: t.label, section: t.section ?? 'Clothing', subs: [] }))
  return [...builtIn, ...own]
}

// Appearance

export type ThemeChoice = 'light' | 'dark' | 'system'
const THEME_KEY = 'fash:theme'
const themeStore = createStore<ThemeChoice>((localStorage.getItem(THEME_KEY) as ThemeChoice | null) ?? 'system')

export function useTheme(): [ThemeChoice, (t: ThemeChoice) => void] {
  const [theme, setTheme] = useStore(themeStore)
  const choose = useCallback((t: ThemeChoice) => {
    localStorage.setItem(THEME_KEY, t)
    setTheme(t)
  }, [setTheme])
  return [theme, choose]
}

/** Apply the theme to <html> and keep following the phone when set to system. */
export function useApplyTheme() {
  const [theme] = useStore(themeStore)
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && media.matches)
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#141617' : '#f3f4f4')
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])
}
