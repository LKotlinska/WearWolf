import { describe, expect, it } from 'vitest'
import { detectColours, hexToRgb, nameColour } from './colours'
import { COLOURS } from './tags'
import photos from './fixtures/photos.json'

const name = (hex: string) => nameColour(...hexToRgb(hex))

describe('nameColour', () => {
  it.each([
    ['#000000', 'Black'],
    ['#1C1F21', 'Black'],
    ['#FFFFFF', 'White'],
    ['#F4F3EF', 'White'],
    ['#FFFDD0', 'Cream'],
    ['#808080', 'Grey'],
    ['#9EA3A6', 'Grey'],
    ['#FF0000', 'Red'],
    ['#7A2632', 'Burgundy'],
    ['#800000', 'Burgundy'],
    ['#DC143C', 'Red'],
    ['#FFC0CB', 'Light pink'],
    ['#FF69B4', 'Pink'],
    ['#E59AB0', 'Pink'],
    ['#FFA500', 'Orange'],
    ['#D9792B', 'Orange'],
    ['#FFD700', 'Yellow'],
    ['#E3C042', 'Yellow'],
    ['#008000', 'Green'],
    ['#3F6E4E', 'Green'],
    ['#2F4A3A', 'Forest green'],
    ['#0000FF', 'Blue'],
    ['#000080', 'Navy'],
    ['#3B5679', 'Blue'],
    ['#A9C3DB', 'Light blue'],
    ['#87CEEB', 'Light blue'],
    ['#800080', 'Purple'],
    ['#6D4C8E', 'Purple'],
    ['#6B4430', 'Brown'],
    ['#8B4513', 'Brown'],
    ['#D8C8AA', 'Beige'],
    ['#CDB89A', 'Beige'],
    ['#E6DECC', 'Cream'],
    ['#C19A6B', 'Camel'],
  ])('%s is %s', (hex, expected) => {
    expect(name(hex)).toBe(expected)
  })

  // Gold and Silver are finishes picked by hand; Mix is not one colour.
  const detectable = Object.entries(COLOURS).filter(([n]) => !['Gold', 'Silver', 'Mix'].includes(n))
  it.each(detectable)('the %s swatch is named %s', (colour, hex) => {
    expect(name(hex)).toBe(colour)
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
    expect(detectColours(data, 40, 40)).toEqual(['Burgundy'])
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
function knit(base: [number, number, number], opts: { shift?: number; channel?: number; folds?: number; bg?: string } = {}) {
  const { shift = 10, channel = 0, folds = 0, bg = '#F4F3EF' } = opts
  let seed = 7
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
  const hex = (c: number[]) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
  return image(48, 48, (x, y) => {
    if (x < 8 || x > 40 || y < 6 || y > 42) return bg
    const dark = folds && (x < 8 + folds || x > 40 - folds) ? 0.55 : 1
    const s = rand() * shift
    return hex(base.map((v) => (v + s + rand() * channel) * dark))
  })
}

describe('detectColours on muted fabrics', () => {
  it('names a dark olive knit olive, not black or grey', () => {
    expect(detectColours(knit([60, 63, 48], { shift: 12, folds: 6 }), 48, 48)).toEqual(['Olive'])
  })

  it('names a dark navy knit navy', () => {
    expect(detectColours(knit([28, 31, 44], { shift: 8 }), 48, 48)).toEqual(['Navy'])
  })

  it('names a dark brown knit brown', () => {
    expect(detectColours(knit([58, 46, 38], { shift: 8 }), 48, 48)).toEqual(['Brown'])
  })

  it('keeps a black knit with colour noise black', () => {
    expect(detectColours(knit([30, 30, 30], { shift: 6, channel: 8 }), 48, 48)).toEqual(['Black'])
  })

  it('keeps a charcoal knit charcoal', () => {
    expect(detectColours(knit([72, 72, 74], { shift: 10, channel: 5 }), 48, 48)).toEqual(['Charcoal'])
  })

  // Warm light tints the whole scene, so the white background is warm too.
  it('keeps dark grey and black neutral under warm light', () => {
    expect(detectColours(knit([78, 74, 68], { shift: 10, channel: 3, bg: '#F4EBDC' }), 48, 48)).toEqual(['Charcoal'])
    expect(detectColours(knit([34, 31, 28], { shift: 6, channel: 3, bg: '#F4EBDC' }), 48, 48)).toEqual(['Black'])
  })
})

// Real phone photos (about 64 px), clothes hanging on a white door.
describe('detectColours on real photos', () => {
  const photo = (name: string) => {
    const p = (photos as Record<string, { w: number; h: number; rgba: string }>)[name]
    const bytes = Uint8ClampedArray.from(atob(p.rgba), (c) => c.charCodeAt(0))
    return detectColours(bytes, p.w, p.h)
  }
  // Off-white and beige sit on the line between Cream and Beige; either is fine.
  const cases: [string, string[]][] = [
    ['1-brown-pants', ['Brown']],
    ['2-cream', ['Cream', 'Beige']],
    ['3-dark-brown', ['Brown']],
    ['4-pastel-blue', ['Light blue']],
    ['5-beige-brown', ['Brown']],
    ['6-beige', ['Beige', 'Cream']],
    ['7-white-beige', ['Cream', 'Beige']],
    ['olive-sweater', ['Olive']],
  ]
  for (const [name, main] of cases) {
    it(`names ${name} ${main.join(' or ')}`, () => {
      const found = photo(name)
      expect(main).toContain(found[0])
      expect(found).toHaveLength(1)
      expect(found).not.toContain('Grey')
      expect(found).not.toContain('Charcoal')
      expect(found).not.toContain('Black')
    })
  }
})
