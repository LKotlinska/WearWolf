import 'fake-indexeddb/auto'
import { beforeEach, expect, it } from 'vitest'
import { db, newItem } from './db'
import { applyTags } from './tagging'

beforeEach(() => db.items.clear())

it('replaces type and adds the other tags without removing existing ones', async () => {
  const a = { ...newItem(new Blob(), new Blob(), []), type: 'Shirt', styles: ['Casual'] }
  const b = newItem(new Blob(), new Blob(), [])
  await db.items.bulkAdd([a, b])
  await applyTags([a.id, b.id], { type: ['Blouse'], styles: ['Romantic', 'Casual'], warmth: ['Warm'], occasions: [] })
  const [ra, rb] = await db.items.bulkGet([a.id, b.id])
  expect(ra).toMatchObject({ type: 'Blouse', styles: ['Casual', 'Romantic'], warmth: ['Warm'] })
  expect(rb).toMatchObject({ type: 'Blouse', styles: ['Romantic', 'Casual'], warmth: ['Warm'] })
})

it('keeps the type when none is picked', async () => {
  const a = { ...newItem(new Blob(), new Blob(), []), type: 'Shirt' }
  await db.items.add(a)
  await applyTags([a.id], { type: [], styles: ['Simple'], warmth: [], occasions: [] })
  expect((await db.items.get(a.id))?.type).toBe('Shirt')
})

it('adds fabrics and finishes, and sets pattern and switches only when picked', async () => {
  const a = { ...newItem(new Blob(), new Blob(), []), fabrics: ['Wool'], pattern: 'Stripes', rainFriendly: true }
  const b = newItem(new Blob(), new Blob(), [])
  await db.items.bulkAdd([a, b])
  await applyTags([a.id, b.id], { type: [], styles: [], warmth: [], occasions: [], fabrics: ['Knit'], finishes: ['Sheer'], pattern: null, uncomfortable: true, rainFriendly: null })
  const [ra, rb] = await db.items.bulkGet([a.id, b.id])
  expect(ra).toMatchObject({ fabrics: ['Wool', 'Knit'], finishes: ['Sheer'], pattern: 'Stripes', uncomfortable: true, rainFriendly: true })
  expect(rb).toMatchObject({ fabrics: ['Knit'], finishes: ['Sheer'], pattern: 'Plain', uncomfortable: true, rainFriendly: false })
  await applyTags([a.id], { type: [], styles: [], warmth: [], occasions: [], pattern: 'Floral', rainFriendly: false })
  expect(await db.items.get(a.id)).toMatchObject({ pattern: 'Floral', rainFriendly: false, uncomfortable: true })
})
