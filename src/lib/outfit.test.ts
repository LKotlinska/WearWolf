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
    const ok = item('Shirts & Blouses', 'White')
    const list = [
      ok,
      item('Shirts & Blouses', 'Blue', { inLaundry: true }),
      item('Shirts & Blouses', 'Red', { warmth: ['Hot'] }),
      item('Shirts & Blouses', 'Green', { occasions: ['Formal'] }),
      item('Shirts & Blouses', 'Pink', { uncomfortable: true }),
      item('Shirts & Blouses', 'Grey', { styles: [] }),
    ]
    expect(eligible(list, settings({ comfy: true, occasion: 'Everyday' }))).toEqual([ok])
  })

  it('treats items without warmth as fitting any weather', () => {
    expect(eligible([item('Shirts & Blouses', 'White', { warmth: [] })], settings({ weather: 'Cold' }))).toHaveLength(1)
  })

  it('ignores warmth when no weather is picked', () => {
    const list = [item('Shirts & Blouses', 'White', { warmth: ['Hot'] }), item('Coats', 'Black', { warmth: ['Cold'] })]
    expect(eligible(list, settings({ weather: null }))).toHaveLength(2)
    expect(eligible(list, settings({ weather: 'Hot' }))).toHaveLength(1)
  })

  it('treats items without an occasion as everyday', () => {
    expect(eligible([item('Shirts & Blouses', 'White')], settings({ occasion: 'Everyday' }))).toHaveLength(1)
    expect(eligible([item('Shirts & Blouses', 'White')], settings({ occasion: 'Work' }))).toHaveLength(0)
  })

  it('skips types it does not know, such as custom ones', () => {
    expect(slotOf({ type: 'Corset' })).toBeNull()
    expect(eligible([item('Corset', 'Black')], settings())).toHaveLength(0)
  })
})

describe('generate', () => {
  const wardrobe = [
    item('Knitwear', 'Red'),
    item('T-shirts & Tops', 'White'),
    item('Jeans', 'Blue'),
    item('Trousers', 'Black'),
    item('Flats', 'Black'),
    item('Coats', 'Beige', { warmth: ['Cold'] }),
    item('Bags', 'Brown'),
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
    for (const r of results) if (r.ok) expect(types(r.outfit.pieces)).not.toContain('Coats')
    const cold = [1, 2, 3, 4, 5, 6].map((seed) => generate(wardrobe, settings({ weather: 'Cold' }), opts(seed)))
    expect(cold.some((r) => r.ok && types(r.outfit.pieces).includes('Coats'))).toBe(true)
  })

  it('keeps fixed pieces', () => {
    const red = wardrobe[0]
    for (const seed of [1, 2, 3]) {
      const r = generate(wardrobe, settings(), { ...opts(seed), fixed: [red] })
      expect(r.ok && r.outfit.pieces.includes(red)).toBe(true)
    }
  })

  it('can build around a dress', () => {
    const dress = item('Dresses', 'Green')
    const r = generate([...wardrobe, dress], settings(), { ...opts(), fixed: [dress] })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(types(r.outfit.pieces)).toContain('Dresses')
      expect(r.outfit.pieces.map(slotOf)).not.toContain('top')
      expect(r.outfit.pieces.map(slotOf)).not.toContain('bottom')
    }
  })

  it('never suggests a combination the user said no to', () => {
    const small = [item('Shirts & Blouses', 'White'), item('Jeans', 'Blue')]
    const key = outfitKey(small.map((i) => i.id))
    const r = generate(small, settings(), { ...opts(), disliked: new Set([key]) })
    expect(r.ok).toBe(false)
  })

  it('explains what is missing', () => {
    const r = generate([item('Shirts & Blouses', 'White'), item('Flats', 'Black')], settings({ weather: 'Cold' }), opts())
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.message).toMatch(/no bottoms or dresses/)
  })

  it('builds outfits from all warmths when no weather is picked', () => {
    const wardrobe = [item('Shirts & Blouses', 'White', { warmth: ['Hot'] }), item('Trousers', 'Black', { warmth: ['Cold'] }), item('Flats', 'Black')]
    const r = generate(wardrobe, settings({ weather: null }), opts())
    expect(r.ok).toBe(true)
    const none = generate([item('Shirts & Blouses', 'White')], settings({ weather: null }), opts())
    if (!none.ok) expect(none.message).toMatch(/^Not enough clothes for these settings: no bottoms or dresses fit. Add and tag more clothes.$/)
  })

  it('starts from a piece in the picked style', () => {
    const goth = item('Skirts', 'Black', { styles: ['Goth'] })
    const r = generate([...wardrobe, goth], settings({ style: 'Goth' }), opts())
    expect(r.ok && r.outfit.pieces.includes(goth)).toBe(true)
  })
})

describe('scoreOutfit', () => {
  const ctx = { settings: settings(), now: NOW }

  it('likes neutrals with one accent more than three bright colours', () => {
    const calm = scoreOutfit([item('Knitwear', 'Red'), item('Trousers', 'Black'), item('Flats', 'Black')], ctx)
    const loud = scoreOutfit([item('Knitwear', 'Red'), item('Trousers', 'Green'), item('Flats', 'Yellow')], ctx)
    expect(calm.score).toBeGreaterThan(loud.score)
    expect(calm.title).toBe('Red accent on black')
  })

  it('treats blue jeans as a neutral', () => {
    const s = scoreOutfit([item('T-shirts & Tops', 'Yellow'), item('Jeans', 'Blue')], ctx)
    expect(s.title).toBe('Yellow accent on denim')
  })

  it('treats navy, camel and olive as neutrals and compares bright shades by family', () => {
    expect(scoreOutfit([item('Knitwear', 'Burgundy'), item('Trousers', 'Navy'), item('Flats', 'Camel')], ctx).title).toBe('Burgundy accent on navy')
    expect(scoreOutfit([item('Knitwear', 'Cream'), item('Trousers', 'Olive')], ctx).title).toBe('Cream and olive')
    expect(scoreOutfit([item('Shirts & Blouses', 'Light blue'), item('Trousers', 'Navy')], ctx).title).toBe('Light blue accent on navy')
    expect(scoreOutfit([item('Shirts & Blouses', 'Burgundy'), item('Skirts', 'Red')], ctx).title).toBe('Shades of red')
  })

  it('prefers pieces not worn lately and says so', () => {
    const old = item('Knitwear', 'Grey', { lastWorn: NOW - 70 * DAY })
    const recent = item('Knitwear', 'Grey', { lastWorn: NOW - DAY })
    const trousers = item('Trousers', 'Black', { lastWorn: NOW - DAY })
    const a = scoreOutfit([old, trousers], ctx)
    const b = scoreOutfit([recent, trousers], ctx)
    expect(a.score).toBeGreaterThan(b.score)
    expect(a.reason).toMatch(/hasn’t been worn in 2 months/)
  })

  it('likes one patterned piece, not two clashing ones', () => {
    const one = scoreOutfit([item('Shirts & Blouses', 'White', { pattern: 'Stripes' }), item('Trousers', 'Black')], ctx)
    const two = scoreOutfit([item('Shirts & Blouses', 'Red', { pattern: 'Stripes' }), item('Trousers', 'Green', { pattern: 'Checks' })], ctx)
    expect(one.score).toBeGreaterThan(two.score)
  })

  it('rewards rain-friendly shoes when it rains', () => {
    const rain = { settings: settings({ rain: true }), now: NOW }
    const dry = scoreOutfit([item('Shirts & Blouses', 'White'), item('Jeans', 'Blue'), item('Flats', 'Black', { rainFriendly: true })], rain)
    const wet = scoreOutfit([item('Shirts & Blouses', 'White'), item('Jeans', 'Blue'), item('Flats', 'Black')], rain)
    expect(dry.score).toBeGreaterThan(wet.score)
  })
})

describe('alternatives', () => {
  it('offers other pieces for the same slot, best first', () => {
    const top = item('Knitwear', 'Red')
    const bottom = item('Trousers', 'Black')
    const all = [top, bottom, item('Shirts & Blouses', 'White'), item('Shirts & Blouses', 'Green'), item('Jeans', 'Blue')]
    const alts = alternatives(all, [top, bottom], top, settings(), NOW)
    expect(alts.map((a) => a.item.type)).toEqual(['Shirts & Blouses', 'Shirts & Blouses'])
    expect(alts[0].outfit.score).toBeGreaterThanOrEqual(alts[1].outfit.score)
  })
})

describe('reason', () => {
  it('adds to the title instead of repeating it', () => {
    const coat = item('Coats', 'Beige', { warmth: ['Cold'], rainFriendly: true })
    const s = scoreOutfit([item('Knitwear', 'Red'), item('Trousers', 'Black'), coat], { settings: settings({ weather: 'Cold', rain: true }), now: NOW })
    expect(s.reason).not.toContain(s.title)
    expect(s.reason).toContain('The beige coat keeps it warm.')
    expect(s.reason).toContain('The beige coat is rain-friendly.')
  })

  it('says so when nothing fits the picked style', () => {
    const s = scoreOutfit([item('Knitwear', 'Red'), item('Trousers', 'Black')], { settings: settings({ style: 'Punk' }), now: NOW })
    expect(s.reason).toMatch(/Nothing in Punk fits/)
  })
})

describe('forgotten', () => {
  it('lists items not worn in 60 days, oldest first, counting never-worn ones from when they were added', () => {
    const recent = item('Shirts & Blouses', 'White', { lastWorn: NOW - 10 * DAY })
    const old = item('Skirts', 'Beige', { lastWorn: NOW - 90 * DAY })
    const older = item('Coats', 'Black', { lastWorn: NOW - 200 * DAY })
    const neverOld = item('Dresses', 'Orange', { lastWorn: null, createdAt: NOW - 120 * DAY })
    const neverNew = item('Hats', 'Black', { lastWorn: null, createdAt: NOW - 5 * DAY })
    expect(forgotten([recent, old, older, neverOld, neverNew], NOW)).toEqual([older, neverOld, old])
  })
})

describe('layers', () => {
  const tee = item('T-shirts & Tops', 'White')
  const shirt = item('Shirts & Blouses', 'Blue')
  const sweater = item('Knitwear', 'Grey')
  const jeans = item('Jeans', 'Blue')
  const cardigan = item('Blazers & Cardigans', 'Beige', { subtype: 'Cardigan' })
  const blazer = item('Blazers & Cardigans', 'Navy', { subtype: 'Blazer' })
  const coat = item('Coats', 'Camel', { subtype: 'Wool' })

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
    const wardrobe = [tee, item('T-shirts & Tops', 'Black'), shirt, jeans, item('Trousers', 'Black'), item('Flats', 'Black'), cardigan, blazer, coat].map((i) => ({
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
        if (t.includes('Coats') && t.includes('Blazers & Cardigans') && r.outfit.pieces.some((p) => p.subtype === 'Blazer')) {
          expect(weather).toBe('Cold')
          coatOverJacket++
        }
        if (t.filter((x) => x === 'T-shirts & Tops' || x === 'Shirts & Blouses').length === 2) openShirt++
      }
    }
    expect(coatOverJacket).toBeGreaterThan(0)
    expect(openShirt).toBeGreaterThan(0)
  })

  it('lists the coat before the jacket, and an open shirt after the top under it', () => {
    expect(types(sortPieces([shirt, blazer, jeans, coat, tee].filter((p) => p !== blazer)))).toEqual(['Coats', 'T-shirts & Tops', 'Shirts & Blouses', 'Jeans'])
    expect(types(sortPieces([tee, blazer, coat, jeans]))).toEqual(['Coats', 'Blazers & Cardigans', 'T-shirts & Tops', 'Jeans'])
  })

  it('says how the layers go together', () => {
    const ctx = { settings: settings({ weather: 'Cold' }), now: NOW }
    expect(scoreOutfit([tee, jeans, blazer, coat], ctx).reason).toContain('The camel wool coat goes over the navy blazer.')
    expect(scoreOutfit([tee, shirt, jeans], ctx).reason).toContain('The blue shirt is worn open over the white top.')
  })

  it('offers only swaps that layer sensibly', () => {
    const alts = alternatives([tee, shirt, sweater, jeans], [tee, shirt, jeans], shirt, settings(), NOW)
    expect(alts.map((a) => a.item)).toEqual([])
  })
})

describe('dressiness', () => {
  it('comes from the sub-category or shoe type, else the category nudged by occasion and style', () => {
    expect(dressiness(item('Heels', 'Black'))).toBe(3)
    expect(dressiness(item('Sneakers', 'Black'))).toBe(1)
    expect(dressiness(item('Knitwear', 'Black'))).toBe(2)
    expect(dressiness(item('Knitwear', 'Black', { occasions: ['Evening'] }))).toBe(3)
    expect(dressiness(item('Trousers', 'Black', { styles: ['Sporty'] }))).toBe(1)
  })

  it('prefers pieces that are equally dressy, and scores known clashes lower', () => {
    const ctx = { settings: settings(), now: NOW }
    const blazer = item('Blazers & Cardigans', 'Black', { subtype: 'Blazer' })
    const shirt = item('Shirts & Blouses', 'White')
    const loafers = item('Loafers', 'Black')
    const smart = scoreOutfit([blazer, item('Shirts & Blouses', 'White', { subtype: 'Blouse' }), item('Trousers', 'Black', { subtype: 'Tailored' }), item('Heels', 'Black')], ctx)
    const mixed = scoreOutfit([blazer, shirt, item('Trousers', 'Black', { subtype: 'Cargo' }), item('Sneakers', 'Black')], ctx)
    expect(smart.score).toBeGreaterThan(mixed.score)
    expect(smart.reason).toContain('Everything is equally dressy.')

    const puffer = item('Coats', 'Black', { subtype: 'Puffer' })
    const clash = scoreOutfit([puffer, shirt, item('Trousers', 'Black'), item('Heels', 'Black')], ctx)
    const fine = scoreOutfit([puffer, shirt, item('Trousers', 'Black'), loafers], ctx)
    expect(fine.score).toBeGreaterThan(clash.score)
  })

  it('still scores items without a kind sensibly', () => {
    const ctx = { settings: settings(), now: NOW }
    const same = scoreOutfit([item('Shirts & Blouses', 'White'), item('Trousers', 'Black'), item('Flats', 'Black')], ctx)
    const hoodie = scoreOutfit([item('Sweatshirts & Hoodies', 'White'), item('Trousers', 'Black', { occasions: ['Formal'] }), item('Flats', 'Black')], ctx)
    expect(same.score).toBeGreaterThan(hoodie.score)
  })
})
