import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createBackup, restoreBackup } from './backup'
import { db, newItem } from './db'

const blob = (text: string, type = 'image/webp') => new Blob([text], { type })

beforeEach(async () => {
  await db.items.clear()
  await db.customTags.clear()
  await db.outfits.clear()
  await db.votes.clear()
})

describe('backup', () => {
  it('restores items, photos and custom tags exactly', async () => {
    const item = { ...newItem(blob('photo-bytes'), blob('thumb-bytes'), ['Red']), type: 'Sweater', styles: ['Gothic', 'Risqué'] }
    await db.items.add(item)
    await db.customTags.add({ group: 'Style', label: 'Witchy' })

    const file = await createBackup()
    await db.items.clear()
    await db.customTags.clear()

    const result = await restoreBackup(file)
    expect(result).toEqual({ added: 1, updated: 0 })

    const restored = await db.items.get(item.id)
    expect(restored?.type).toBe('Sweater')
    expect(restored?.styles).toEqual(['Goth', 'Risqué'])
    expect(await restored!.photo.text()).toBe('photo-bytes')
    expect(restored!.photo.type).toBe('image/webp')
    expect(await restored!.thumb.text()).toBe('thumb-bytes')
    expect((await db.customTags.toArray()).map((t) => t.label).sort()).toEqual(['Risqué', 'Witchy'])
  })

  it('keeps items that are not in the backup and counts updates', async () => {
    const a = newItem(blob('a'), blob('a'), [])
    await db.items.add(a)
    const file = await createBackup()
    const b = newItem(blob('b'), blob('b'), [])
    await db.items.add(b)

    const result = await restoreBackup(file)
    expect(result).toEqual({ added: 0, updated: 1 })
    expect(await db.items.count()).toBe(2)
  })

  it('keeps the uncropped original and the crop of a cropped photo', async () => {
    const crop = { x: 0.1, y: 0.05, w: 0.8, h: 0.9 }
    const item = { ...newItem(blob('cropped'), blob('t'), []), original: blob('original', 'image/jpeg'), crop }
    await db.items.add(item)
    const file = await createBackup()
    await db.items.clear()
    await restoreBackup(file)
    const restored = await db.items.get(item.id)
    expect(await restored!.original!.text()).toBe('original')
    expect(restored!.original!.type).toBe('image/jpeg')
    expect(restored!.crop).toEqual(crop)
  })

  it('handles photos larger than one encoding chunk', async () => {
    const bytes = new Uint8Array(100_000).map((_, i) => i % 256)
    const item = newItem(new Blob([bytes], { type: 'image/jpeg' }), blob('t'), [])
    await db.items.add(item)
    const file = await createBackup()
    await db.items.clear()
    await restoreBackup(file)
    const restored = await db.items.get(item.id)
    expect(new Uint8Array(await restored!.photo.arrayBuffer())).toEqual(bytes)
  })

  it('rejects files that are not backups', async () => {
    await expect(restoreBackup(blob('{"hello":1}', 'application/json'))).rejects.toThrow('not a wardrobe backup')
    await expect(restoreBackup(blob('not json', 'text/plain'))).rejects.toThrow('not a wardrobe backup')
  })

  it('restores saved outfits and votes', async () => {
    const outfit = { id: 'o1', createdAt: 1, itemIds: ['a', 'b'], title: 'Red accent on black', name: 'Gig night', reason: 'Red accent on black.', weather: 'Mild', occasion: null, style: 'Goth', wornCount: 2, lastWorn: 5 }
    await db.outfits.add(outfit)
    await db.votes.add({ key: 'a+b', vote: -1, createdAt: 1 })
    const file = await createBackup()
    await db.outfits.clear()
    await db.votes.clear()
    await restoreBackup(file)
    expect(await db.outfits.get('o1')).toEqual(outfit)
    expect((await db.votes.get('a+b'))?.vote).toBe(-1)
  })
})
