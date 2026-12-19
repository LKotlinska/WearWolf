import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { describe, expect, it } from 'vitest'
import { WardrobeDB } from './db'
import { migrateStyles } from './tags'

describe('style migration', () => {
  it('renames old styles and drops duplicates', () => {
    expect(migrateStyles(['Gothic', 'Casual', 'Glamour', 'Elaborate', 'Witchy'])).toEqual(['Goth', 'Casual', 'Glamorous', 'Witchy'])
  })

  it('upgrades a phone database made with the old style list', async () => {
    const name = 'migration-test'
    const old = new Dexie(name)
    old.version(1).stores({ items: 'id, createdAt, type', customTags: '++id, group, &[group+label]' })
    await old.table('items').bulkAdd([
      { id: 'a', createdAt: 1, type: 'Dress', styles: ['Cute', 'Dark academia'] },
      { id: 'b', createdAt: 2, type: 'Top', styles: ['Risqué', 'Simple'] },
    ])
    await old.table('customTags').add({ group: 'Style', label: 'Witchy' })
    old.close()

    const db = new WardrobeDB(name)
    expect((await db.items.get('a'))?.styles).toEqual(['Feminine', 'Dark Academia'])
    expect((await db.items.get('b'))?.styles).toEqual(['Risqué', 'Minimalist'])
    const tags = (await db.customTags.where('group').equals('Style').toArray()).map((t) => t.label).sort()
    expect(tags).toEqual(['Risqué', 'Witchy'])
    db.close()
  })
})
