import 'fake-indexeddb/auto'
import { beforeEach, expect, it, vi } from 'vitest'
import { db } from './db'

const processPhoto = vi.hoisted(() => vi.fn())
vi.mock('./images', () => ({ processPhoto }))

// The store module reads the saved theme when it loads.
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} })
const { addFiles, clearImport, importSnapshot, removeEntry, removeFailed, retryFailed } = await import('./stores')

const ok = () => ({ photo: new Blob(['p']), thumb: new Blob(['t']), colours: ['Black'] })
const flush = () => vi.waitFor(() => expect(importSnapshot().entries.every((e) => e.status === 'done' || e.status === 'failed')).toBe(true))

/** A picked file whose bytes can't be read, as when Android withdraws access. */
function unreadable(name: string): File {
  const f = new File(['x'], name, { type: 'image/jpeg' })
  f.arrayBuffer = () => Promise.reject(new DOMException('gone', 'NotReadableError'))
  return f
}

beforeEach(async () => {
  clearImport()
  processPhoto.mockReset()
  processPhoto.mockImplementation(async () => ok())
  await db.items.clear()
})

it('copies every photo and adds it to the wardrobe', async () => {
  addFiles([new File(['a'], 'a.jpg'), new File(['b'], 'b.jpg'), new File(['c'], 'c.jpg')])
  await flush()
  expect(importSnapshot().entries.map((e) => e.status)).toEqual(['done', 'done', 'done'])
  expect(await db.items.count()).toBe(3)
  // processPhoto gets the copied bytes, not the picked File.
  expect(processPhoto.mock.calls.every(([b]) => !(b instanceof File))).toBe(true)
})

it('retries a photo once before marking it failed', async () => {
  processPhoto.mockRejectedValueOnce(new Error('busy'))
  addFiles([new File(['a'], 'a.jpg')])
  await flush()
  expect(importSnapshot().entries[0].status).toBe('done')
  expect(processPhoto).toHaveBeenCalledTimes(2)
})

it('marks an unreadable file failed with a reason, and removes it', async () => {
  addFiles([unreadable('x.jpg'), new File(['b'], 'b.jpg')])
  await flush()
  const [bad, good] = importSnapshot().entries
  expect(bad).toMatchObject({ status: 'failed', error: expect.any(String) })
  expect(good.status).toBe('done')
  removeEntry(bad.key)
  expect(importSnapshot().entries).toEqual([good])
})

it('tries failed photos again', async () => {
  processPhoto.mockRejectedValue(new Error('cannot decode'))
  addFiles([new File(['a'], 'a.jpg')])
  await flush()
  expect(importSnapshot().entries[0].status).toBe('failed')
  processPhoto.mockImplementation(async () => ok())
  retryFailed()
  await flush()
  expect(importSnapshot().entries[0].status).toBe('done')
})

it('removes only the failed photos', async () => {
  processPhoto.mockImplementation(async (b: Blob) => {
    if ((await b.text()) === 'bad') throw new Error('cannot decode')
    return ok()
  })
  addFiles([new File(['bad'], 'bad.jpg'), new File(['good'], 'good.jpg')])
  await flush()
  removeFailed()
  expect(importSnapshot().entries.map((e) => e.name)).toEqual(['good.jpg'])
})
