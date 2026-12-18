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
