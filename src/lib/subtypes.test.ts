import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { createBackup, restoreBackup } from './backup'
import { db, displayName, newItem, WardrobeDB, type Item } from './db'
import { kindOptions, matches, toggleFilter } from './filter'
import { slotOf } from './outfit'
import { applyTags } from './tagging'
import { CATEGORIES, migrateType, sectionOf, SECTIONS, subtypesOf } from './tags'

const item = (over: Partial<Item>): Item => ({ ...newItem(new Blob(), new Blob(), []), ...over })

beforeEach(async () => {
  await db.items.clear()
  await db.customTags.clear()
})

describe('categories', () => {
  it('sit in three sections, with unique plural labels', () => {
    expect(SECTIONS).toEqual(['Clothing', 'Shoes', 'Accessories'])
    expect(new Set(CATEGORIES.map((c) => c.label)).size).toBe(CATEGORIES.length)
    expect(sectionOf('Jeans')).toBe('Clothing')
    expect(sectionOf('Heels')).toBe('Shoes')
    expect(sectionOf('Necklaces')).toBe('Accessories')
    expect(sectionOf('Kimonos')).toBeUndefined()
  })

  it('have sub-categories for built-in categories only', () => {
    expect(subtypesOf('Jeans')).toContain('Wide leg')
    expect(subtypesOf('Skirts')).toEqual(['Maxi', 'Midi', 'Mini'])
    expect(subtypesOf('Blazers & Cardigans')).toEqual(['Blazer', 'Cardigan'])
    expect(subtypesOf('Bags')).toEqual([])
    expect(subtypesOf('Kimonos')).toEqual([])
  })

  it('give every built-in category an outfit slot', () => {
    for (const c of CATEGORIES) expect(slotOf({ type: c.label }), c.label).not.toBeNull()
  })

  it('name the item', () => {
    expect(displayName(item({ type: 'Jeans', subtype: 'Wide leg', colours: ['Blue'] }))).toBe('Blue wide-leg jeans')
    expect(displayName(item({ type: 'Skirts', subtype: 'Midi', colours: ['Navy'] }))).toBe('Navy midi skirt')
    expect(displayName(item({ type: 'Knitwear', colours: ['Cream'] }))).toBe('Cream sweater')
    expect(displayName(item({ type: 'Heels', colours: ['Black'] }))).toBe('Black heels')
    // A sub-category that doesn't belong to the category is ignored.
    expect(displayName(item({ type: 'Bags', subtype: 'Wide leg', colours: ['Black'] }))).toBe('Black bag')
    expect(displayName(item({ type: 'Kimonos', colours: ['Red'] }))).toBe('Red kimonos')
  })
})

describe('migration from types', () => {
  const cases: [Partial<Item>, Partial<Item>][] = [
    [{ type: 'T-shirt' }, { type: 'T-shirts & Tops', subtype: 'T-shirts' }],
    [{ type: 'Top', subtype: 'Crop top' }, { type: 'T-shirts & Tops', subtype: 'Tops' }],
    [{ type: 'Shirt' }, { type: 'Shirts & Blouses', subtype: 'Shirt' }],
    [{ type: 'Blouse' }, { type: 'Shirts & Blouses', subtype: 'Blouse' }],
    [{ type: 'Sweater', subtype: 'Turtleneck' }, { type: 'Knitwear', subtype: '' }],
    [{ type: 'Hoodie' }, { type: 'Sweatshirts & Hoodies', subtype: '' }],
    [{ type: 'Cardigan' }, { type: 'Blazers & Cardigans', subtype: 'Cardigan' }],
    [{ type: 'Jacket', subtype: 'Blazer' }, { type: 'Blazers & Cardigans', subtype: 'Blazer' }],
    [{ type: 'Jacket', subtype: 'Denim jacket' }, { type: 'Jackets', subtype: 'Denim' }],
    [{ type: 'Jacket' }, { type: 'Jackets', subtype: '' }],
    [{ type: 'Coat', subtype: 'Wool coat' }, { type: 'Coats', subtype: 'Wool' }],
    [{ type: 'Trousers', subtype: 'Wide-leg' }, { type: 'Trousers', subtype: '' }],
    [{ type: 'Trousers', subtype: 'Tailored' }, { type: 'Trousers', subtype: 'Tailored' }],
    [{ type: 'Skirt', subtype: 'Mini' }, { type: 'Skirts', subtype: 'Mini' }],
    [{ type: 'Dress' }, { type: 'Dresses', subtype: '' }],
    [{ type: 'Shoes', subtype: 'Trainers' }, { type: 'Sneakers', subtype: '' }],
    [{ type: 'Shoes', subtype: 'Ankle boots' }, { type: 'Boots', subtype: '' }],
    [{ type: 'Shoes' }, { type: '', subtype: '' }],
    [{ type: 'Boots' }, { type: 'Boots', subtype: '' }],
    [{ type: 'Jewellery' }, { type: '', subtype: '' }],
    [{ type: 'Scarf' }, { type: 'Scarves', subtype: '' }],
  ]
  it.each(cases)('maps %o to %o', (from, to) => {
    expect(migrateType({ type: '', ...from })).toMatchObject(to)
  })

  it('leaves new and custom categories alone, so it can run twice', () => {
    for (const c of CATEGORIES) for (const s of ['', ...c.subs.map((x) => x.label)]) {
      expect(migrateType({ type: c.label, subtype: s })).toEqual({ type: c.label, subtype: s })
    }
    expect(migrateType({ type: 'Kimono', subtype: '' })).toEqual({ type: 'Kimono', subtype: '' })
  })

  it('upgrades a phone database from types to categories', async () => {
    const name = 'category-migration-test'
    const old = new Dexie(name)
    old.version(3).stores({ items: 'id, createdAt, type', customTags: '++id, group, &[group+label]', outfits: 'id, createdAt', votes: 'key' })
    await old.table('items').bulkAdd([
      { id: 'a', createdAt: 1, type: 'Boots', styles: [] },
      { id: 'b', createdAt: 2, type: 'Coat', subtype: 'Trench', styles: [] },
      { id: 'c', createdAt: 3, type: 'Jewellery', styles: [] },
    ])
    old.close()

    const upgraded = new WardrobeDB(name)
    expect(await upgraded.items.get('a')).toMatchObject({ type: 'Boots', subtype: '' })
    expect(await upgraded.items.get('b')).toMatchObject({ type: 'Coats', subtype: 'Trench' })
    expect(await upgraded.items.get('c')).toMatchObject({ type: '' })
    upgraded.close()
  })

  it('maps an older backup, and leaves a new one as it is', async () => {
    const heels = item({ type: 'Shoes', subtype: 'Heels' })
    await db.items.add(heels)
    const json = JSON.parse(await (await createBackup()).text())
    await db.items.clear()

    await restoreBackup(new Blob([JSON.stringify({ ...json, version: 4 })]))
    expect(await db.items.get(heels.id)).toMatchObject({ type: 'Heels', subtype: '' })

    // A custom category named like an old type survives a new backup.
    await db.items.put({ ...heels, type: 'Shoes', subtype: '' })
    const fresh = await createBackup()
    await db.items.clear()
    await restoreBackup(fresh)
    expect((await db.items.get(heels.id))?.type).toBe('Shoes')
  })
})

describe('sub-category filter', () => {
  const wide = item({ type: 'Jeans', subtype: 'Wide leg' })
  const skinny = item({ type: 'Jeans', subtype: 'Skinny' })
  const plain = item({ type: 'Jeans' })

  it('narrows to the picked sub-categories', () => {
    const f = { Type: ['Jeans'], Kind: ['Wide leg'] }
    expect(matches(wide, f)).toBe(true)
    expect(matches(skinny, f)).toBe(false)
    expect(matches(plain, f)).toBe(false)
    expect(matches(plain, { Type: ['Jeans'] })).toBe(true)
  })

  it('offers the sub-categories of the picked categories', () => {
    expect(kindOptions({})).toEqual([])
    expect(kindOptions({ Type: ['Bags', 'Coats'] })).toEqual(['Wool', 'Trench', 'Puffer'])
  })

  it('drops sub-categories when their category is unpicked', () => {
    const f = toggleFilter({ Type: ['Jeans', 'Coats'], Kind: ['Skinny', 'Trench'] }, 'Type', 'Jeans')
    expect(f).toEqual({ Type: ['Coats'], Kind: ['Trench'] })
  })

  it('finds sub-categories by search', () => {
    expect(matches(wide, {}, 'wide')).toBe(true)
    expect(matches(skinny, {}, 'wide')).toBe(false)
  })
})

describe('tag together with a sub-category', () => {
  it('sets the sub-category with the category, and clears one that no longer fits', async () => {
    const jeans = item({ type: 'Jeans', subtype: 'Skinny' })
    const jeans2 = item({ type: 'Jeans', subtype: 'Skinny' })
    const blank = item({})
    await db.items.bulkAdd([jeans, jeans2, blank])

    await applyTags([jeans.id, blank.id], { type: ['Jeans'], subtype: 'Relaxed', styles: [], warmth: [], occasions: [] })
    expect(await db.items.get(jeans.id)).toMatchObject({ type: 'Jeans', subtype: 'Relaxed' })
    expect(await db.items.get(blank.id)).toMatchObject({ type: 'Jeans', subtype: 'Relaxed' })

    // Same category, none picked: the sub-category stays. Another category: it goes.
    await applyTags([jeans2.id], { type: ['Jeans'], styles: [], warmth: [], occasions: [] })
    expect((await db.items.get(jeans2.id))?.subtype).toBe('Skinny')
    await applyTags([jeans2.id], { type: ['Bags'], styles: [], warmth: [], occasions: [] })
    expect((await db.items.get(jeans2.id))?.subtype).toBe('')
  })
})
