import { describe, expect, it } from 'vitest'
import { dragCrop, FULL_CROP, isFullCrop } from './images'

const close = (r: { x: number; y: number; w: number; h: number }, e: typeof r) => {
  for (const k of ['x', 'y', 'w', 'h'] as const) expect(r[k]).toBeCloseTo(e[k])
}

describe('dragCrop', () => {
  it('moves a corner and keeps the opposite corner still', () => {
    close(dragCrop(FULL_CROP, 'nw', 0.2, 0.1), { x: 0.2, y: 0.1, w: 0.8, h: 0.9 })
    close(dragCrop(FULL_CROP, 'se', -0.3, -0.25), { x: 0, y: 0, w: 0.7, h: 0.75 })
  })

  it('moves an edge in one direction only', () => {
    close(dragCrop(FULL_CROP, 'e', -0.4, 0.3), { x: 0, y: 0, w: 0.6, h: 1 })
  })

  it('keeps the box inside the photo and at least 10% in size', () => {
    close(dragCrop(FULL_CROP, 'w', 2, 0), { x: 0.9, y: 0, w: 0.1, h: 1 })
    close(dragCrop({ x: 0.2, y: 0.2, w: 0.5, h: 0.5 }, 'nw', -1, -1), { x: 0, y: 0, w: 0.7, h: 0.7 })
  })

  it('moves the whole box without resizing it', () => {
    close(dragCrop({ x: 0.2, y: 0.2, w: 0.5, h: 0.5 }, 'move', 0.4, -0.5), { x: 0.5, y: 0, w: 0.5, h: 0.5 })
  })

  it('knows when nothing is cropped', () => {
    expect(isFullCrop(undefined)).toBe(true)
    expect(isFullCrop(FULL_CROP)).toBe(true)
    expect(isFullCrop({ x: 0.1, y: 0, w: 0.9, h: 1 })).toBe(false)
  })
})
