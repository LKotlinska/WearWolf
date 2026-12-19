import { describe, expect, it } from 'vitest'
import { newItem, type Item } from './db'
import { matches, toggleFilter } from './filter'

const item = (over: Partial<Item>): Item => ({ ...newItem(new Blob(), new Blob(), []), ...over })

const sweater = item({ type: 'Sweater', colours: ['Red'], styles: ['Casual', 'Dark Academia'], warmth: ['Cold'] })
const dress = item({ type: 'Dress', colours: ['Black'], styles: ['Goth'], warmth: ['Mild', 'Warm'], occasions: ['Evening'] })

describe('matches', () => {
  it('shows everything with no filters', () => {
    expect(matches(sweater, {})).toBe(true)
  })

  it('ORs options within a group', () => {
    const f = { Type: ['Sweater', 'Dress'] }
    expect(matches(sweater, f)).toBe(true)
    expect(matches(dress, f)).toBe(true)
  })

  it('ANDs groups', () => {
    const f = { Type: ['Sweater', 'Dress'], Warmth: ['Cold'] }
    expect(matches(sweater, f)).toBe(true)
    expect(matches(dress, f)).toBe(false)
  })

  it('finds shades under their family colour', () => {
    const navy = item({ type: 'Trousers', colours: ['Navy'] })
    expect(matches(navy, { Colour: ['Blue'] })).toBe(true)
    expect(matches(navy, { Colour: ['Navy'] })).toBe(true)
    expect(matches(item({ colours: ['Blue'] }), { Colour: ['Navy'] })).toBe(false)
    expect(matches(navy, {}, 'blue')).toBe(true)
  })

  it('treats items with no occasion as everyday', () => {
    expect(matches(sweater, { Occasion: ['Everyday'] })).toBe(true)
    expect(matches(dress, { Occasion: ['Everyday'] })).toBe(false)
  })

  it('searches names and tags, every word must match', () => {
    expect(matches(sweater, {}, 'red')).toBe(true)
    expect(matches(sweater, {}, 'dark academia')).toBe(true)
    expect(matches(sweater, {}, 'red gothic')).toBe(false)
  })
})

describe('toggleFilter', () => {
  it('adds and removes a value', () => {
    const on = toggleFilter({}, 'Colour', 'Red')
    expect(on.Colour).toEqual(['Red'])
    expect(toggleFilter(on, 'Colour', 'Red').Colour).toEqual([])
  })
})
