import { describe, expect, it } from 'vitest'
import { detectColours, hexToRgb, nameColour } from './colours'

const name = (hex: string) => nameColour(...hexToRgb(hex))

describe('nameColour', () => {
  it.each([
    ['#000000', 'Black'],
    ['#1C1F21', 'Black'],
    ['#FFFFFF', 'White'],
    ['#F4F3EF', 'White'],
    ['#FFFDD0', 'White'],
    ['#808080', 'Grey'],
    ['#9EA3A6', 'Grey'],
    ['#FF0000', 'Red'],
    ['#7A2632', 'Red'],
    ['#800000', 'Red'],
    ['#DC143C', 'Red'],
    ['#FFC0CB', 'Pink'],
    ['#FF69B4', 'Pink'],
    ['#E59AB0', 'Pink'],
    ['#FFA500', 'Orange'],
    ['#D9792B', 'Orange'],
    ['#FFD700', 'Yellow'],
    ['#E3C042', 'Yellow'],
    ['#008000', 'Green'],
    ['#3F6E4E', 'Green'],
    ['#2F4A3A', 'Green'],
    ['#0000FF', 'Blue'],
    ['#000080', 'Blue'],
    ['#3B5679', 'Blue'],
    ['#A9C3DB', 'Blue'],
    ['#87CEEB', 'Blue'],
    ['#800080', 'Purple'],
    ['#6D4C8E', 'Purple'],
    ['#6B4430', 'Brown'],
    ['#8B4513', 'Brown'],
    ['#D8C8AA', 'Beige'],
    ['#CDB89A', 'Beige'],
    ['#E6DECC', 'Beige'],
    ['#C19A6B', 'Beige'],
  ])('%s is %s', (hex, expected) => {
    expect(name(hex)).toBe(expected)
  })
})

function image(width: number, height: number, paint: (x: number, y: number) => string): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b] = hexToRgb(paint(x, y))
      const i = (y * width + x) * 4
      data.set([r, g, b, 255], i)
    }
  }
  return data
}

describe('detectColours', () => {
  it('ignores a plain background and finds the garment colour', () => {
    const data = image(40, 40, (x, y) => (x > 10 && x < 30 && y > 8 && y < 32 ? '#7A2632' : '#F4F3EF'))
    expect(detectColours(data, 40, 40)).toEqual(['Red'])
  })

  it('finds an accent colour', () => {
    const data = image(40, 40, (x, y) => {
      if (x <= 6 || x >= 34 || y <= 4 || y >= 36) return '#9EA3A6'
      return y < 24 ? '#1C1F21' : '#E3C042'
    })
    expect(detectColours(data, 40, 40)).toEqual(['Black', 'Yellow'])
  })

  it('still finds a white garment on a white background', () => {
    const data = image(30, 30, () => '#FFFFFF')
    expect(detectColours(data, 30, 30)).toEqual(['White'])
  })
})

// A knitted garment on a light background: each pixel varies a little, like real fabric.
function knit(base: [number, number, number], opts: { shift?: number; channel?: number; folds?: number } = {}) {
  const { shift = 10, channel = 0, folds = 0 } = opts
  let seed = 7
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
  const hex = (c: number[]) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
  return image(48, 48, (x, y) => {
    if (x < 8 || x > 40 || y < 6 || y > 42) return '#F4F3EF'
    const dark = folds && (x < 8 + folds || x > 40 - folds) ? 0.55 : 1
    const s = rand() * shift
    return hex(base.map((v) => (v + s + rand() * channel) * dark))
  })
}

describe('detectColours on muted fabrics', () => {
  it('names a dark olive knit green, not black or grey', () => {
    expect(detectColours(knit([60, 63, 48], { shift: 12, folds: 6 }), 48, 48)).toEqual(['Green'])
  })

  it('names a dark navy knit blue', () => {
    expect(detectColours(knit([28, 31, 44], { shift: 8 }), 48, 48)).toEqual(['Blue'])
  })

  it('names a dark brown knit brown', () => {
    expect(detectColours(knit([58, 46, 38], { shift: 8 }), 48, 48)).toEqual(['Brown'])
  })

  it('keeps a black knit with colour noise black', () => {
    expect(detectColours(knit([30, 30, 30], { shift: 6, channel: 8 }), 48, 48)).toEqual(['Black'])
  })

  it('keeps a charcoal knit grey', () => {
    expect(detectColours(knit([72, 72, 74], { shift: 10, channel: 5 }), 48, 48)).toEqual(['Grey'])
  })

  it('keeps grey and black grey and black under warm light', () => {
    expect(detectColours(knit([78, 74, 68], { shift: 10, channel: 3 }), 48, 48)).toEqual(['Grey'])
    expect(detectColours(knit([34, 31, 28], { shift: 6, channel: 3 }), 48, 48)).toEqual(['Black'])
  })
})
