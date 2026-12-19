import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { db, newItem, requestPersistence } from './db'
import type { Filters } from './filter'
import { processPhoto } from './images'
import { BUILT_IN, type CustomGroup } from './tags'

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

export type ImportStatus = 'waiting' | 'processing' | 'done' | 'failed'
export interface ImportEntry {
  key: string
  name: string
  status: ImportStatus
  itemId?: string
  error?: string
}
interface ImportState {
  entries: ImportEntry[]
  selected: string[]
}

const importStore = createStore<ImportState>({ entries: [], selected: [] })
const files = new Map<string, File>()
let running = false

export const useImport = () => useStore(importStore)

export function addFiles(list: FileList | File[]) {
  const added: ImportEntry[] = [...list].map((file) => {
    const key = crypto.randomUUID()
    files.set(key, file)
    return { key, name: file.name, status: 'waiting' }
  })
  importStore.set((s) => ({ ...s, entries: [...s.entries, ...added] }))
  void requestPersistence()
  void runQueue()
}

function update(key: string, patch: Partial<ImportEntry>) {
  importStore.set((s) => ({ ...s, entries: s.entries.map((e) => (e.key === key ? { ...e, ...patch } : e)) }))
}

async function runQueue() {
  if (running) return
  running = true
  try {
    for (;;) {
      const next = importStore.get().entries.find((e) => e.status === 'waiting')
      if (!next) break
      update(next.key, { status: 'processing' })
      const file = files.get(next.key)
      try {
        if (!file) throw new Error('File is no longer available')
        const { photo, thumb, colours } = await processPhoto(file)
        const item = newItem(photo, thumb, colours)
        await db.items.add(item)
        update(next.key, { status: 'done', itemId: item.id })
      } catch (err) {
        update(next.key, { status: 'failed', error: err instanceof Error ? err.message : String(err) })
      } finally {
        files.delete(next.key)
      }
    }
  } finally {
    running = false
  }
}

export function clearImport() {
  if (running) {
    // Keep entries that are still working; drop finished ones.
    importStore.set((s) => ({
      entries: s.entries.filter((e) => e.status === 'waiting' || e.status === 'processing'),
      selected: [],
    }))
  } else {
    importStore.set({ entries: [], selected: [] })
  }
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
