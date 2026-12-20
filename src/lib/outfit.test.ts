import { describe, expect, it } from 'vitest'
import { newItem, type Item } from './db'
import { alternatives, DEFAULT_SETTINGS, dressiness, eligible, forgotten, generate, layersWork, outfitKey, scoreOutfit, seededRng, slotOf, sortPieces, type OutfitSettings } from './outfit'

const NOW = Date.UTC(2026, 11, 19)
const DAY = 86_400_000
let n = 0

function item(type: string, colour: string, extra: Partial<Item> = {}): Item {
  const blob = new Blob([''])
  return {
    ...newItem(blob, blob, []),
    id: `${type}-${colour}-${n++}`,
    createdAt: NOW - 100 * DAY,
    type,
    colours: [colour],
    styles: ['Casual'],
    warmth: ['Mild', 'Cold'],
    ...extra,
  }
}

const settings = (s: Partial<OutfitSettings> = {}): OutfitSettings => ({ ...DEFAULT_SETTINGS, weather: 'Mild', ...s })
const opts = (seed = 1) => ({ now: NOW, rng: seededRng(seed) })
const types = (pieces: Item[]) => pieces.map((p) => p.type)

describe('eligible', () => {
  it('leaves out laundry, wrong warmth, wrong occasion, uncomfortable and untagged items', () => {
    const ok = item('Shirt', 'White')
    const list = [
      ok,
      item('Shirt', 'Blue', { inLaundry: true }),
      item('Shirt', 'Red', { warmth: ['Hot'] }),
      item('Shirt', 'Green', { occasions: ['Formal'] }),
      item('Shirt', 'Pink', { uncomfortable: true }),
      item('Shirt', 'Grey', { styles: [] }),
    ]
    expect(eligible(list, settings({ comfy: true, occasion: 'Everyday' }))).toEqual([ok])
  })

  it('treats items without warmth as fitting any weather', () => {
    expect(eligible([item('Shirt', 'White', { warmth: [] })], settings({ weather: 'Cold' }))).toHaveLength(1)
  })

  it('ignores warmth when no weather is picked', () => {
    const list = [item('Shirt', 'White', { warmth: ['Hot'] }), item('Coat', 'Black', { warmth: ['Cold'] })]
    expect(eligible(list, settings({ weather: null }))).toHaveLength(2)
    expect(eligible(list, settings({ weather: 'Hot' }))).toHaveLength(1)
  })

  it('treats items without an occasion as everyday', () => {
    expect(eligible([item('Shirt', 'White')], settings({ occasion: 'Everyday' }))).toHaveLength(1)
    expect(eligible([item('Shirt', 'White')], settings({ occasion: 'Work' }))).toHaveLength(0)
  })

  it('skips types it does not know, such as custom ones', () => {
    expect(slotOf({ type: 'Corset' })).toBeNull()
    expect(eligible([item('Corset', 'Black')], settings())).toHaveLength(0)
  })
})

describe('generate', () => {
  const wardrobe = [
    item('Sweater', 'Red'),
    item('T-shirt', 'White'),
    item('Jeans', 'Blue'),
    item('Trousers', 'Black'),
    item('Shoes', 'Black'),
    item('Coat', 'Beige', { warmth: ['Cold'] }),
    item('Bag', 'Brown'),
  ]

  it('builds a top, a bottom and shoes', () => {
    const r = generate(wardrobe, settings(), opts())
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const slots = r.outfit.pieces.map(slotOf)
    expect(slots).toContain('top')
    expect(slots).toContain('bottom')
    expect(slots).toContain('shoes')
    expect(r.outfit.score).toBeGreaterThan(0)
    expect(r.outfit.title.length).toBeGreaterThan(3)
  })

  it('only uses a coat in cold weather', () => {
    const results = [1, 2, 3, 4, 5, 6].map((seed) => generate(wardrobe, settings({ weather: 'Mild' }), opts(seed)))
    for (const r of results) if (r.ok) expect(types(r.outfit.pieces)).not.toContain('Coat')
    const cold = [1, 2, 3, 4, 5, 6].map((seed) => generate(wardrobe, settings({ weather: 'Cold' }), opts(seed)))
    expect(cold.some((r) => r.ok && types(r.outfit.pieces).includes('Coat'))).toBe(true)
  })

  it('keeps fixed pieces', () => {
    const red = wardrobe[0]
    for (const seed of [1, 2, 3]) {
      const r = generate(wardrobe, settings(), { ...opts(seed), fixed: [red] })
      expect(r.ok && r.outfit.pieces.includes(red)).toBe(true)
    }
  })

  it('can build around a dress', () => {
    const dress = item('Dress', 'Green')
    const r = generate([...wardrobe, dress], settings(), { ...opts(), fixed: [dress] })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(types(r.outfit.pieces)).toContain('Dress')
      expect(r.outfit.pieces.map(slotOf)).not.toContain('top')
      expect(r.outfit.pieces.map(slotOf)).not.toContain('bottom')
    }
  })

  it('never suggests a combination the user said no to', () => {
    const small = [item('Shirt', 'White'), item('Jeans', 'Blue')]
    const key = outfitKey(small.map((i) => i.id))
    const r = generate(small, settings(), { ...opts(), disliked: new Set([key]) })
    expect(r.ok).toBe(false)
  })

  it('explains what is missing', () => {
    const r = generate([item('Shirt', 'White'), item('Shoes', 'Black')], settings({ weather: 'Cold' }), opts())
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.message).toMatch(/no bottoms or dresses/)
  })

  it('builds outfits from all warmths when no weather is picked', () => {
    const wardrobe = [item('Shirt', 'White', { warmth: ['Hot'] }), item('Trousers', 'Black', { warmth: ['Cold'] }), item('Shoes', 'Black')]
    const r = generate(wardrobe, settings({ weather: null }), opts())
    expect(r.ok).toBe(true)
    const none = generate([item('Shirt', 'White')], settings({ weather: null }), opts())
    if (!none.ok) expect(none.message).toMatch(/^Not enough clothes for these settings: no bottoms or dresses fit. Add and tag more clothes.$/)
  })

  it('starts from a piece in the picked style', () => {
    const goth = item('Skirt', 'Black', { styles: ['Goth'] })
    const r = generate([...wardrobe, goth], settings({ style: 'Goth' }), opts())
    expect(r.ok && r.outfit.pieces.includes(goth)).toBe(true)
  })
})

describe('scoreOutfit', () => {
  const ctx = { settings: settings(), now: NOW }

  it('likes neutrals with one accent more than three bright colours', () => {
    const calm = scoreOutfit([item('Sweater', 'Red'), item('Trousers', 'Black'), item('Shoes', 'Black')], ctx)
    const loud = scoreOutfit([item('Sweater', 'Red'), item('Trousers', 'Green'), item('Shoes', 'Yellow')], ctx)
    expect(calm.score).toBeGreaterThan(loud.score)
    expect(calm.title).toBe('Red accent on black')
  })

  it('treats blue jeans as a neutral', () => {
    const s = scoreOutfit([item('T-shirt', 'Yellow'), item('Jeans', 'Blue')], ctx)
    expect(s.title).toBe('Yellow accent on denim')
  })

  it('treats navy, camel and olive as neutrals and compares bright shades by family', () => {
    expect(scoreOutfit([item('Sweater', 'Burgundy'), item('Trousers', 'Navy'), item('Shoes', 'Camel')], ctx).title).toBe('Burgundy accent on navy')
    expect(scoreOutfit([item('Sweater', 'Cream'), item('Trousers', 'Olive')], ctx).title).toBe('Cream and olive')
    expect(scoreOutfit([item('Shirt', 'Light blue'), item('Trousers', 'Navy')], ctx).title).toBe('Light blue accent on navy')
    expect(scoreOutfit([item('Shirt', 'Burgundy'), item('Skirt', 'Red')], ctx).title).toBe('Shades of red')
  })

  it('prefers pieces not worn lately and says so', () => {
    const old = item('Sweater', 'Grey', { lastWorn: NOW - 70 * DAY })
    const recent = item('Sweater', 'Grey', { lastWorn: NOW - DAY })
    const trousers = item('Trousers', 'Black', { lastWorn: NOW - DAY })
    const a = scoreOutfit([old, trousers], ctx)
    const b = scoreOutfit([recent, trousers], ctx)
    expect(a.score).toBeGreaterThan(b.score)
    expect(a.reason).toMatch(/hasn’t been worn in 2 months/)
  })

  it('likes one patterned piece, not two clashing ones', () => {
    const one = scoreOutfit([item('Shirt', 'White', { pattern: 'Stripes' }), item('Trousers', 'Black')], ctx)
    const two = scoreOutfit([item('Shirt', 'Red', { pattern: 'Stripes' }), item('Trousers', 'Green', { pattern: 'Checks' })], ctx)
    expect(one.score).toBeGreaterThan(two.score)
  })

  it('rewards rain-friendly shoes when it rains', () => {
    const rain = { settings: settings({ rain: true }), now: NOW }
    const dry = scoreOutfit([item('Shirt', 'White'), item('Jeans', 'Blue'), item('Shoes', 'Black', { rainFriendly: true })], rain)
    const wet = scoreOutfit([item('Shirt', 'White'), item('Jeans', 'Blue'), item('Shoes', 'Black')], rain)
    expect(dry.score).toBeGreaterThan(wet.score)
  })
})

describe('alternatives', () => {
  it('offers other pieces for the same slot, best first', () => {
    const top = item('Sweater', 'Red')
    const bottom = item('Trousers', 'Black')
    const all = [top, bottom, item('Shirt', 'White'), item('Shirt', 'Green'), item('Jeans', 'Blue')]
    const alts = alternatives(all, [top, bottom], top, settings(), NOW)
    expect(alts.map((a) => a.item.type)).toEqual(['Shirt', 'Shirt'])
    expect(alts[0].outfit.score).toBeGreaterThanOrEqual(alts[1].outfit.score)
  })
})

describe('reason', () => {
  it('adds to the title instead of repeating it', () => {
    const coat = item('Coat', 'Beige', { warmth: ['Cold'], rainFriendly: true })
    const s = scoreOutfit([item('Sweater', 'Red'), item('Trousers', 'Black'), coat], { settings: settings({ weather: 'Cold', rain: true }), now: NOW })
    expect(s.reason).not.toContain(s.title)
    expect(s.reason).toContain('The beige coat keeps it warm.')
    expect(s.reason).toContain('The beige coat is rain-friendly.')
  })

  it('says so when nothing fits the picked style', () => {
    const s = scoreOutfit([item('Sweater', 'Red'), item('Trousers', 'Black')], { settings: settings({ style: 'Punk' }), now: NOW })
    expect(s.reason).toMatch(/Nothing in Punk fits/)
  })
})

describe('forgotten', () => {
  it('lists items not worn in 60 days, oldest first, counting never-worn ones from when they were added', () => {
    const recent = item('Shirt', 'White', { lastWorn: NOW - 10 * DAY })
    const old = item('Skirt', 'Beige', { lastWorn: NOW - 90 * DAY })
    const older = item('Coat', 'Black', { lastWorn: NOW - 200 * DAY })
    const neverOld = item('Dress', 'Orange', { lastWorn: null, createdAt: NOW - 120 * DAY })
    const neverNew = item('Hat', 'Black', { lastWorn: null, createdAt: NOW - 5 * DAY })
    expect(forgotten([recent, old, older, neverOld, neverNew], NOW)).toEqual([older, neverOld, old])
  })
})

describe('layers', () => {
  const tee = item('T-shirt', 'White')
  const shirt = item('Shirt', 'Blue')
  const sweater = item('Sweater', 'Grey')
  const jeans = item('Jeans', 'Blue')
  const cardigan = item('Cardigan', 'Beige')
  const blazer = item('Jacket', 'Navy', { subtype: 'Blazer' })
  const coat = item('Coat', 'Camel', { subtype: 'Wool coat' })

  it('allows a shirt open over a T-shirt, and a coat over a jacket or cardigan', () => {
    expect(layersWork([tee, shirt, jeans])).toBe(true)
    expect(layersWork([tee, jeans, blazer, coat])).toBe(true)
    expect(layersWork([tee, jeans, cardigan, coat])).toBe(true)
  })

  it('never puts a top under a sweater, or a cardigan under a jacket', () => {
    expect(layersWork([shirt, sweater, jeans])).toBe(false)
    expect(layersWork([tee, sweater, jeans])).toBe(false)
    expect(layersWork([tee, jeans, cardigan, blazer])).toBe(false)
    expect(layersWork([tee, shirt, cardigan, jeans])).toBe(false)
  })

  it('builds a coat over a jacket only when it is cold, and always layers sensibly', () => {
    const wardrobe = [tee, item('T-shirt', 'Black'), shirt, jeans, item('Trousers', 'Black'), item('Shoes', 'Black'), cardigan, blazer, coat].map((i) => ({
      ...i,
      warmth: ['Mild', 'Cold'],
    }))
    let coatOverJacket = 0
    let openShirt = 0
    for (let seed = 1; seed <= 80; seed++) {
      for (const weather of ['Cold', 'Mild'] as const) {
        const r = generate(wardrobe, settings({ weather }), opts(seed))
        if (!r.ok) throw new Error(r.message)
        const t = types(r.outfit.pieces)
        expect(layersWork(r.outfit.pieces)).toBe(true)
        if (t.includes('Coat') && t.includes('Jacket')) {
          expect(weather).toBe('Cold')
          coatOverJacket++
        }
        if (t.filter((x) => x === 'T-shirt' || x === 'Shirt').length === 2) openShirt++
      }
    }
    expect(coatOverJacket).toBeGreaterThan(0)
    expect(openShirt).toBeGreaterThan(0)
  })

  it('lists the coat before the jacket, and an open shirt after the top under it', () => {
    expect(types(sortPieces([shirt, blazer, jeans, coat, tee].filter((p) => p !== blazer)))).toEqual(['Coat', 'T-shirt', 'Shirt', 'Jeans'])
    expect(types(sortPieces([tee, blazer, coat, jeans]))).toEqual(['Coat', 'Jacket', 'T-shirt', 'Jeans'])
  })

  it('says how the layers go together', () => {
    const ctx = { settings: settings({ weather: 'Cold' }), now: NOW }
    expect(scoreOutfit([tee, jeans, blazer, coat], ctx).reason).toContain('The camel wool coat goes over the navy blazer.')
    expect(scoreOutfit([tee, shirt, jeans], ctx).reason).toContain('The blue shirt is worn open over the white t-shirt.')
  })

  it('offers only swaps that layer sensibly', () => {
    const alts = alternatives([tee, shirt, sweater, jeans], [tee, shirt, jeans], shirt, settings(), NOW)
    expect(alts.map((a) => a.item)).toEqual([])
  })
})

describe('dressiness', () => {
  it('comes from the kind, else the type nudged by occasion and style', () => {
    expect(dressiness(item('Shoes', 'Black', { subtype: 'Heels' }))).toBe(3)
    expect(dressiness(item('Shoes', 'Black', { subtype: 'Trainers' }))).toBe(1)
    expect(dressiness(item('Shoes', 'Black'))).toBe(2)
    expect(dressiness(item('Shoes', 'Black', { occasions: ['Evening'] }))).toBe(3)
    expect(dressiness(item('Trousers', 'Black', { styles: ['Sporty'] }))).toBe(1)
  })

  it('prefers pieces that are equally dressy, and scores known clashes lower', () => {
    const ctx = { settings: settings(), now: NOW }
    const blazer = item('Jacket', 'Black', { subtype: 'Blazer' })
    const shirt = item('Shirt', 'White')
    const loafers = item('Shoes', 'Black', { subtype: 'Loafers' })
    const smart = scoreOutfit([blazer, item('Blouse', 'White'), item('Trousers', 'Black', { subtype: 'Tailored' }), item('Shoes', 'Black', { subtype: 'Heels' })], ctx)
    const mixed = scoreOutfit([blazer, shirt, item('Trousers', 'Black', { subtype: 'Cargo' }), item('Shoes', 'Black', { subtype: 'Trainers' })], ctx)
    expect(smart.score).toBeGreaterThan(mixed.score)
    expect(smart.reason).toContain('Everything is equally dressy.')

    const puffer = item('Coat', 'Black', { subtype: 'Puffer' })
    const clash = scoreOutfit([puffer, shirt, item('Trousers', 'Black'), item('Shoes', 'Black', { subtype: 'Heels' })], ctx)
    const fine = scoreOutfit([puffer, shirt, item('Trousers', 'Black'), loafers], ctx)
    expect(fine.score).toBeGreaterThan(clash.score)
  })

  it('still scores items without a kind sensibly', () => {
    const ctx = { settings: settings(), now: NOW }
    const same = scoreOutfit([item('Shirt', 'White'), item('Trousers', 'Black'), item('Shoes', 'Black')], ctx)
    const hoodie = scoreOutfit([item('Hoodie', 'White'), item('Trousers', 'Black', { occasions: ['Formal'] }), item('Shoes', 'Black')], ctx)
    expect(same.score).toBeGreaterThan(hoodie.score)
  })
})
