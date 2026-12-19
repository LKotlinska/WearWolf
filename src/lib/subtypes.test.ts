import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { createBackup, restoreBackup } from './backup'
import { db, displayName, newItem, WardrobeDB, type Item } from './db'
import { kindOptions, matches, toggleFilter } from './filter'
import { applyTags } from './tagging'
import { migrateType, subtypesOf } from './tags'

const item = (over: Partial<Item>): Item => ({ ...newItem(new Blob(), new Blob(), []), ...over })

beforeEach(async () => {
  await db.items.clear()
  await db.customTags.clear()
})

describe('kinds', () => {
  it('belong to built-in types only', () => {
    expect(subtypesOf('Shoes')).toContain('Heels')
    expect(subtypesOf('Skirt')).toEqual(['Mini', 'Midi', 'Maxi'])
    expect(subtypesOf('Bag')).toEqual([])
    expect(subtypesOf('Kimono')).toEqual([])
  })

  it('name the item when set', () => {
    expect(displayName(item({ type: 'Shoes', subtype: 'Heels', colours: ['Black'] }))).toBe('Black heels')
    expect(displayName(item({ type: 'Skirt', subtype: 'Midi', colours: ['Navy'] }))).toBe('Navy midi skirt')
    expect(displayName(item({ type: 'Shoes', subtype: '', colours: ['Black'] }))).toBe('Black shoes')
    // A kind that doesn't belong to the type is ignored.
    expect(displayName(item({ type: 'Bag', subtype: 'Heels', colours: ['Black'] }))).toBe('Black bag')
  })

  it('move Boots to Shoes → Boots', () => {
    expect(migrateType({ type: 'Boots' })).toEqual({ type: 'Shoes', subtype: 'Boots' })
    expect(migrateType({ type: 'Coat', subtype: 'Trench' })).toEqual({ type: 'Coat', subtype: 'Trench' })
  })
})

describe('kind migration', () => {
  it('upgrades a phone database that has Boots as a type', async () => {
    const name = 'boots-migration-test'
    const old = new Dexie(name)
    old.version(3).stores({ items: 'id, createdAt, type', customTags: '++id, group, &[group+label]', outfits: 'id, createdAt', votes: 'key' })
    await old.table('items').bulkAdd([
      { id: 'a', createdAt: 1, type: 'Boots', styles: [] },
      { id: 'b', createdAt: 2, type: 'Coat', styles: [] },
    ])
    old.close()

    const upgraded = new WardrobeDB(name)
    expect(await upgraded.items.get('a')).toMatchObject({ type: 'Shoes', subtype: 'Boots' })
    expect((await upgraded.items.get('b'))?.type).toBe('Coat')
    upgraded.close()
  })

  it('restores an older backup with Boots as Shoes → Boots, and keeps kinds', async () => {
    const boots = item({ type: 'Boots' })
    const heels = item({ type: 'Shoes', subtype: 'Heels' })
    await db.items.bulkAdd([boots, heels])
    const json = JSON.parse(await (await createBackup()).text())
    json.version = 3
    await db.items.clear()

    await restoreBackup(new Blob([JSON.stringify(json)]))
    expect(await db.items.get(boots.id)).toMatchObject({ type: 'Shoes', subtype: 'Boots' })
    expect(await db.items.get(heels.id)).toMatchObject({ type: 'Shoes', subtype: 'Heels' })
  })
})

describe('kind filter', () => {
  const heels = item({ type: 'Shoes', subtype: 'Heels' })
  const trainers = item({ type: 'Shoes', subtype: 'Trainers' })
  const plain = item({ type: 'Shoes' })

  it('narrows to the picked kinds', () => {
    const f = { Type: ['Shoes'], Kind: ['Heels'] }
    expect(matches(heels, f)).toBe(true)
    expect(matches(trainers, f)).toBe(false)
    expect(matches(plain, f)).toBe(false)
  })

  it('offers the kinds of the picked types', () => {
    expect(kindOptions({})).toEqual([])
    expect(kindOptions({ Type: ['Bag', 'Coat'] })).toEqual(['Wool coat', 'Trench', 'Puffer'])
  })

  it('drops kinds when their type is unpicked', () => {
    const f = toggleFilter({ Type: ['Shoes', 'Coat'], Kind: ['Heels', 'Trench'] }, 'Type', 'Shoes')
    expect(f).toEqual({ Type: ['Coat'], Kind: ['Trench'] })
  })

  it('finds kinds by search', () => {
    expect(matches(heels, {}, 'heels')).toBe(true)
    expect(matches(trainers, {}, 'heels')).toBe(false)
  })
})

describe('tag together with a kind', () => {
  it('sets the kind with the type, and clears a kind that no longer fits', async () => {
    const shoes = item({ type: 'Shoes', subtype: 'Heels' })
    const shoes2 = item({ type: 'Shoes', subtype: 'Heels' })
    const blank = item({})
    await db.items.bulkAdd([shoes, shoes2, blank])

    await applyTags([shoes.id, blank.id], { type: ['Shoes'], subtype: 'Boots', styles: [], warmth: [], occasions: [] })
    expect(await db.items.get(shoes.id)).toMatchObject({ type: 'Shoes', subtype: 'Boots' })
    expect(await db.items.get(blank.id)).toMatchObject({ type: 'Shoes', subtype: 'Boots' })

    // Same type, no kind picked: the kind stays. Another type: it goes.
    await applyTags([shoes2.id], { type: ['Shoes'], styles: [], warmth: [], occasions: [] })
    expect((await db.items.get(shoes2.id))?.subtype).toBe('Heels')
    await applyTags([shoes2.id], { type: ['Bag'], styles: [], warmth: [], occasions: [] })
    expect((await db.items.get(shoes2.id))?.subtype).toBe('')
  })
})
