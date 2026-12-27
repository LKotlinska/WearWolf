// Outfit generator: filter, build, score, pick. Pure functions so they can be unit tested.
// Points (out of 100): colour 25, style 20, not worn lately 20, pieces go together 15, pattern 10, fabric 10.

import { displayName, isTagged, type Item } from './db'
import { familyOf, sectionOf, subtypesOf } from './tags'

export const WEATHERS = ['Hot', 'Warm', 'Mild', 'Cold'] as const
export type Weather = (typeof WEATHERS)[number]

export interface OutfitSettings {
  /** null means any weather: warmth is ignored. */
  weather: Weather | null
  rain: boolean
  /** null means any occasion. */
  occasion: string | null
  /** null means any style. */
  style: string | null
  comfy: boolean
  /** An item to build around. */
  startId: string | null
}

export const DEFAULT_SETTINGS: OutfitSettings = {
  weather: null,
  rain: false,
  occasion: null,
  style: null,
  comfy: false,
  startId: null,
}

// Slots

export type Slot = 'layer' | 'top' | 'onePiece' | 'bottom' | 'legwear' | 'shoes' | 'accessory'

/** Display order, top of the body to the feet, accessories last. */
export const SLOT_ORDER: Slot[] = ['layer', 'top', 'onePiece', 'bottom', 'legwear', 'shoes', 'accessory']

export const SLOT_WORD: Record<Slot, string> = {
  layer: 'layer',
  top: 'top',
  onePiece: 'dress',
  bottom: 'bottom',
  legwear: 'tights',
  shoes: 'shoes',
  accessory: 'accessory',
}

const CATEGORY_SLOT: Record<string, Slot> = {
  Jackets: 'layer',
  Coats: 'layer',
  'Blazers & Cardigans': 'layer',
  'T-shirts & Tops': 'top',
  'Shirts & Blouses': 'top',
  Knitwear: 'top',
  'Sweatshirts & Hoodies': 'top',
  Trousers: 'bottom',
  Jeans: 'bottom',
  Skirts: 'bottom',
  Shorts: 'bottom',
  Dresses: 'onePiece',
  Jumpsuits: 'onePiece',
  Tights: 'legwear',
}

/** The slot an item fills, or null for categories the generator doesn't know (such as custom ones). */
export function slotOf(item: Pick<Item, 'type'>): Slot | null {
  const section = sectionOf(item.type)
  if (section === 'Shoes') return 'shoes'
  if (section === 'Accessories') return 'accessory'
  return CATEGORY_SLOT[item.type] ?? null
}

/** The item's sub-category, if it has one that belongs to its category. */
function kindOf(item: Item): string {
  return item.subtype && subtypesOf(item.type).includes(item.subtype) ? item.subtype : ''
}

/**
 * The piece as the layering rules think of it: Cardigan, Jacket, Coat, Shirt (can be worn open),
 * Top (can go under an open shirt), else its category.
 */
function role(item: Item): string {
  const kind = kindOf(item)
  switch (item.type) {
    case 'Blazers & Cardigans':
      return kind === 'Cardigan' ? 'Cardigan' : 'Jacket'
    case 'Jackets':
      return 'Jacket'
    case 'Coats':
      return 'Coat'
    case 'Shirts & Blouses':
      return kind === 'Blouse' ? 'Blouse' : 'Shirt'
    case 'T-shirts & Tops':
      return 'Top'
    default:
      return item.type
  }
}

// Layers

/** How an item layers: a light layer (a cardigan, or a shirt worn open), a jacket or a coat. */
export type LayerRole = 'light' | 'jacket' | 'coat'

/** Tops a shirt can be worn open over. Nothing goes under a sweater. */
const UNDER_OPEN_SHIRT = new Set(['Top'])

/** The top worn underneath, and a shirt worn open over it when there are two tops. */
function tops(pieces: Item[]): { base?: Item; open?: Item } {
  const all = pieces.filter((p) => slotOf(p) === 'top')
  if (all.length < 2) return { base: all[0] }
  const open = all.find((p) => role(p) === 'Shirt')
  return { base: all.find((p) => p !== open), open }
}

export function layerRole(item: Item, pieces: Item[] = []): LayerRole | null {
  const r = role(item)
  if (r === 'Cardigan') return 'light'
  if (r === 'Jacket') return 'jacket'
  if (r === 'Coat') return 'coat'
  if (r === 'Shirt' && tops(pieces).open === item) return 'light'
  return null
}

/**
 * Whether the pieces layer the way people wear them: one top, or a shirt worn open over a
 * T-shirt or top; at most one light layer, one jacket and one coat; a light layer goes under a coat, not a jacket.
 */
export function layersWork(pieces: Item[]): boolean {
  const topCount = pieces.filter((p) => slotOf(p) === 'top').length
  if (topCount > 2) return false
  if (topCount === 2) {
    const { base, open } = tops(pieces)
    if (!open || !base || !UNDER_OPEN_SHIRT.has(role(base))) return false
  }
  const roles = pieces.map((p) => layerRole(p, pieces))
  const count = (r: LayerRole) => roles.filter((x) => x === r).length
  if (count('light') > 1 || count('jacket') > 1 || count('coat') > 1) return false
  return !(count('light') && count('jacket'))
}

/** One sentence on how the layers go together, if there is more than one. */
function layerSentence(pieces: Item[], name: (p: Item) => string): string | null {
  const coat = pieces.find((p) => role(p) === 'Coat')
  const jacket = pieces.find((p) => role(p) === 'Jacket')
  const { base, open } = tops(pieces)
  const cardigan = pieces.find((p) => role(p) === 'Cardigan')
  const under = base ?? pieces.find((p) => slotOf(p) === 'onePiece')
  if (coat && jacket) return `The ${name(coat)} goes over the ${name(jacket)}.`
  if (open && base) return `The ${name(open)} is worn open over the ${name(base)}.`
  if (cardigan && under) return `The ${name(cardigan)} layers over the ${name(under)}.`
  return null
}

// Dressiness: 1 casual, 2 smart, 3 dressy

/** Sub-categories and shoes that set how dressy a piece is, whatever its styles. */
const KIND_DRESSINESS: Record<string, number> = {
  Leather: 2, Denim: 1, Bomber: 1, Rain: 1,
  Wool: 3, Trench: 3, Puffer: 1,
  Blazer: 3, Blouse: 3, 'T-shirts': 1,
  Tailored: 3, Cargo: 1, Leggings: 1, Joggers: 1,
}
const SHOE_DRESSINESS: Record<string, number> = {
  Sneakers: 1, Heels: 3, Flats: 2, Loafers: 2, Sandals: 1, Boots: 2,
}
/** A starting point for categories, nudged by occasions and styles. */
const TYPE_DRESSINESS: Record<string, number> = {
  'Sweatshirts & Hoodies': 1, Jeans: 1, Shorts: 1,
}
const DRESSY_STYLES = new Set(['Elegant', 'Formal', 'Glamorous'])
const CASUAL_STYLES = new Set(['Sporty', 'Beach', 'Comfy'])

/** How dressy a piece is: from its sub-category or shoe type when they say, else its category nudged by occasions and styles. */
export function dressiness(item: Item): number {
  const fixed = KIND_DRESSINESS[kindOf(item)] ?? SHOE_DRESSINESS[item.type]
  if (fixed) return fixed
  let level = TYPE_DRESSINESS[item.type] ?? 2
  if (item.occasions.some((o) => o === 'Formal' || o === 'Evening') || item.styles.some((s) => DRESSY_STYLES.has(s))) level++
  if (item.styles.some((s) => CASUAL_STYLES.has(s))) level--
  return Math.max(1, Math.min(3, level))
}

/** Pairs that rarely work, by sub-category or category. */
const CLASHES: [string, string][] = [
  ['Puffer', 'Heels'],
  ['Sweatshirts & Hoodies', 'Blazer'],
  ['Sandals', 'Wool'],
  ['Sandals', 'Puffer'],
]

/** Pieces of a like dressiness go together; a known clash scores nothing. */
function togetherScore(pieces: Item[]): { points: number; level?: number } {
  const main = pieces.filter((p) => slotOf(p) !== 'accessory' && slotOf(p) !== 'legwear')
  const labels = new Set(main.map((p) => kindOf(p) || p.type))
  if (CLASHES.some(([a, b]) => labels.has(a) && labels.has(b))) return { points: 0 }
  const levels = main.map(dressiness)
  const spread = Math.max(...levels) - Math.min(...levels)
  return { points: [15, 11, 3][spread], level: spread === 0 ? levels[0] : undefined }
}

// Filter

/** Items that suit the settings. Untagged items and items in the laundry are left out. */
export function eligible(items: Item[], s: OutfitSettings): Item[] {
  return items.filter((i) => {
    if (!isTagged(i) || i.inLaundry || !slotOf(i)) return false
    // Items without warmth suit any weather.
    if (s.weather && i.warmth.length && !i.warmth.includes(s.weather)) return false
    if (s.comfy && i.uncomfortable) return false
    if (s.occasion) {
      const occasions = i.occasions.length ? i.occasions : ['Everyday']
      if (!occasions.includes(s.occasion)) return false
    }
    return true
  })
}

// Colour

// Wardrobe neutrals go with nearly anything, including the soft shades of colours like navy and olive.
const NEUTRALS = new Set(['Black', 'White', 'Grey', 'Beige', 'Brown', 'Gold', 'Silver', 'Cream', 'Charcoal', 'Camel', 'Taupe', 'Khaki', 'Nude', 'Navy', 'Olive'])
/** Colour wheel order (by family), for neighbouring colours. Pink sits between purple and red. */
const WHEEL = ['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple', 'Pink']
const OPPOSITES = [
  ['Red', 'Green'],
  ['Orange', 'Blue'],
  ['Yellow', 'Purple'],
  ['Pink', 'Green'],
]

/** Blue jeans go with everything, so they count as a neutral. */
function isNeutral(item: Item, colour: string): boolean {
  return NEUTRALS.has(colour) || isDenim(item, colour)
}

function isDenim(item: Item, colour: string) {
  return item.type === 'Jeans' && familyOf(colour) === 'Blue'
}

function lower(s: string) {
  return s.toLowerCase()
}

function colourScore(pieces: Item[]): { points: number; phrase: string } {
  const main = pieces.map((p) => ({ item: p, colour: p.colours[0] ?? 'Grey' }))
  // Bright colours are compared by family (burgundy is a red); phrases use the piece's own shade.
  const brightPieces = main.filter((m) => !isNeutral(m.item, m.colour))
  const bright = [...new Set(brightPieces.map((m) => familyOf(m.colour)))]
  const shade = (family: string) => brightPieces.find((m) => familyOf(m.colour) === family)!.colour
  // The neutral covering the most: prefer big pieces (not accessories).
  const neutralOrder = main
    .filter((m) => isNeutral(m.item, m.colour) && slotOf(m.item) !== 'accessory')
    .map((m) => (isDenim(m.item, m.colour) ? 'denim' : lower(m.colour)))
  const base = neutralOrder[0]

  if (bright.includes('Mix')) {
    if (bright.length === 1) return { points: 27, phrase: base ? `Print with ${base}` : 'A print with calm pieces' }
    return { points: 10, phrase: 'A print with more colour' }
  }
  if (bright.length === 0) {
    const names = [...new Set(neutralOrder)]
    if (names.length === 1) return { points: 24, phrase: `All ${names[0]}` }
    if (names.length === 2) return { points: 25, phrase: `${cap(names[0])} and ${names[1]}` }
    return { points: 24, phrase: 'All neutrals' }
  }
  if (bright.length === 1) {
    const c = lower(shade(bright[0]))
    const many = brightPieces.length > 1
    if (!base) return { points: 30, phrase: many ? `Shades of ${lower(bright[0])}` : cap(c) }
    return { points: 30, phrase: `${cap(c)} accent on ${base}` }
  }
  if (bright.length === 2) {
    const [a, b] = bright
    const da = WHEEL.indexOf(a)
    const dbi = WHEEL.indexOf(b)
    const dist = Math.min(Math.abs(da - dbi), WHEEL.length - Math.abs(da - dbi))
    const [sa, sb] = [lower(shade(a)), lower(shade(b))]
    if (dist === 1) return { points: 26, phrase: `${cap(sa)} and ${sb} sit side by side` }
    if (OPPOSITES.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) {
      return { points: 24, phrase: `${cap(sa)} and ${sb} contrast` }
    }
    return { points: 12, phrase: `${cap(sa)} with ${sb}` }
  }
  return { points: 5, phrase: 'Lots of colour' }
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

// Style

/** Styles that sit quietly next to anything. */
const BASIC_STYLES = new Set(['Basic', 'Minimalist', 'Casual', 'Comfy'])

function styleScore(pieces: Item[], style: string | null): { points: number; statement?: Item } {
  const main = pieces.filter((p) => slotOf(p) !== 'accessory')
  if (style) {
    const statement = pieces.find((p) => p.styles.includes(style))
    if (!statement) return { points: 0 }
    const others = main.filter((p) => p !== statement)
    if (!others.length) return { points: 25, statement }
    const fit = others.filter(
      (p) => p.styles.includes(style) || p.styles.some((s) => BASIC_STYLES.has(s) || statement.styles.includes(s)),
    ).length
    return { points: 15 + Math.round((10 * fit) / others.length), statement }
  }
  if (main.length < 2) return { points: 20 }
  let pairs = 0
  let good = 0
  for (let i = 0; i < main.length; i++) {
    for (let j = i + 1; j < main.length; j++) {
      pairs++
      const a = main[i].styles
      const b = main[j].styles
      if (a.some((s) => b.includes(s)) || a.some((s) => BASIC_STYLES.has(s)) || b.some((s) => BASIC_STYLES.has(s))) good++
    }
  }
  return { points: Math.round((25 * good) / pairs) }
}

// Not worn lately

const DAY = 86_400_000

export function daysUnworn(item: Item, now: number): number {
  return Math.floor((now - (item.lastWorn ?? item.createdAt)) / DAY)
}

/** Items count as forgotten after this many days without being worn. */
export const FORGOTTEN_DAYS = 60

/** Items not worn (or, if never worn, added) at least FORGOTTEN_DAYS ago, oldest first. */
export function forgotten(items: Item[], now = Date.now()): Item[] {
  return items
    .filter((i) => daysUnworn(i, now) >= FORGOTTEN_DAYS)
    .sort((a, b) => daysUnworn(b, now) - daysUnworn(a, now))
}

function freshnessScore(pieces: Item[], now: number): number {
  const avg = pieces.reduce((sum, p) => sum + Math.min(1, daysUnworn(p, now) / 60), 0) / pieces.length
  return Math.round(20 * avg)
}

// Pattern and fabric

function isPatterned(item: Item) {
  return (item.pattern && item.pattern !== 'Plain') || item.colours.includes('Mix')
}

function patternScore(pieces: Item[]): number {
  const patterned = pieces.filter(isPatterned)
  if (patterned.length === 0) return 12
  if (patterned.length === 1) return 15
  if (patterned.length === 2) {
    const [a, b] = patterned
    // Two prints work when they share a colour family.
    return a.colours.some((c) => b.colours.map(familyOf).includes(familyOf(c))) ? 9 : 3
  }
  return 0
}

function fabricScore(pieces: Item[]): number {
  const tagged = pieces.filter((p) => slotOf(p) !== 'accessory' && p.fabrics.length)
  if (tagged.length < 2) return 7
  const distinct = new Set(tagged.flatMap((p) => p.fabrics))
  return distinct.size >= 2 ? 10 : 5
}

// Score

export interface Scored {
  pieces: Item[]
  score: number
  /** A short phrase about the colours, also used as a saved outfit's title. */
  title: string
  /** Sentences on why it works, beyond the colours. Can be empty. */
  reason: string
}

export function outfitKey(ids: string[]): string {
  return [...ids].sort().join('+')
}

export interface ScoreContext {
  settings: OutfitSettings
  /** Defaults to now. */
  now?: number
  liked?: Set<string>
}

export function scoreOutfit(pieces: Item[], ctx: ScoreContext): Scored {
  const { settings, now = Date.now() } = ctx
  const colour = colourScore(pieces)
  const style = styleScore(pieces, settings.style)
  const together = togetherScore(pieces)
  // The colour, style and pattern scores are rated out of 30, 25 and 15; scaled to their share of 100.
  let score =
    Math.round((colour.points * 25) / 30) +
    Math.round((style.points * 20) / 25) +
    freshnessScore(pieces, now) +
    together.points +
    Math.round((patternScore(pieces) * 10) / 15) +
    fabricScore(pieces)

  if (settings.rain) {
    const shoes = pieces.find((p) => slotOf(p) === 'shoes')
    const layer = pieces.find((p) => slotOf(p) === 'layer')
    if (shoes) score += shoes.rainFriendly ? 5 : -5
    if (layer?.rainFriendly) score += 3
  }
  if (ctx.liked?.has(outfitKey(pieces.map((p) => p.id)))) score += 8
  score = Math.max(0, Math.min(100, score))

  // The title already covers colour; the reason adds what else makes it work.
  const sentences: string[] = []
  const name = (p: Item) => lower(displayName(p))
  if (settings.style && style.statement) {
    sentences.push(`The ${name(style.statement)} brings the ${lower(settings.style)}.`)
  } else if (settings.style) {
    sentences.push(`Nothing in ${settings.style} fits these settings, so this one is style-free.`)
  }
  const layering = layerSentence(pieces, name)
  const layer = pieces.find((p) => slotOf(p) === 'layer')
  if (layering) sentences.push(layering)
  else if (layer && (settings.weather === 'Cold' || settings.weather === 'Mild')) sentences.push(`The ${name(layer)} keeps it warm.`)
  if (together.level && together.level >= 2 && pieces.length >= 3) {
    sentences.push(`Everything is equally ${together.level === 3 ? 'dressy' : 'smart'}.`)
  }
  if (settings.rain) {
    const dry = pieces.filter((p) => p.rainFriendly).map(name)
    if (dry.length) sentences.push(`The ${dry.join(' and ')} ${dry.length > 1 ? 'are' : 'is'} rain-friendly.`)
  }
  const oldest = [...pieces].sort((a, b) => daysUnworn(b, now) - daysUnworn(a, now))[0]
  const days = daysUnworn(oldest, now)
  if (days >= 21) {
    sentences.push(oldest.lastWorn ? `The ${name(oldest)} hasn’t been worn in ${unwornText(days)}.` : `The ${name(oldest)} hasn’t been worn yet.`)
  }
  return { pieces: sortPieces(pieces), score, title: colour.phrase, reason: sentences.join(' ') }
}

export function unwornText(days: number): string {
  if (days < 14) return `${days} days`
  if (days < 63) return `${Math.round(days / 7)} weeks`
  const months = Math.floor(days / 30)
  return months === 1 ? 'a month' : `${months} months`
}

/** Top of the body to the feet: the coat before the jacket before a cardigan, a shirt worn open after the top under it. */
export function sortPieces(pieces: Item[]): Item[] {
  const LAYER_RANK: Record<string, number> = { Coat: 0, Jacket: 1, Cardigan: 2 }
  const rank = (p: Item) => SLOT_ORDER.indexOf(slotOf(p)!) * 10 + (LAYER_RANK[role(p)] ?? 0) + (layerRole(p, pieces) === 'light' && role(p) === 'Shirt' ? 1 : 0)
  return [...pieces].sort((a, b) => rank(a) - rank(b))
}

// Build

export type Rng = () => number

/** A small seeded random generator, so tests are repeatable. */
export function seededRng(seed: number): Rng {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return (s >>> 0) / 4294967296
  }
}

function pick<T>(list: T[], rng: Rng): T | undefined {
  return list.length ? list[Math.floor(rng() * list.length)] : undefined
}

// 'Any' is for when no weather is picked: a layer and tights now and then.
const LAYER_CHANCE: Record<Weather | 'Any', number> = { Cold: 0.9, Mild: 0.5, Warm: 0.15, Hot: 0, Any: 0.35 }
const MAX_ACCESSORIES: Record<Weather | 'Any', number> = { Cold: 2, Mild: 2, Warm: 2, Hot: 1, Any: 2 }

function buildOne(pool: Record<Slot, Item[]>, fixed: Item[], picked: Weather | null, rng: Rng): Item[] | null {
  const weather = picked ?? 'Any'
  const out = [...fixed]
  const has = (slot: Slot) => out.some((p) => slotOf(p) === slot)
  const add = (slot: Slot) => {
    const choice = pick(
      pool[slot].filter((p) => !out.includes(p)),
      rng,
    )
    if (choice) out.push(choice)
    return choice
  }

  // Base: a dress or jumpsuit, or a top and a bottom.
  if (!has('onePiece') && !(has('top') && has('bottom'))) {
    const separatesPossible = (has('top') || pool.top.length > 0) && (has('bottom') || pool.bottom.length > 0)
    const onePiecePossible = pool.onePiece.length > 0 && !has('top') && !has('bottom')
    const separatesWeight = pool.top.length * pool.bottom.length
    const useOnePiece =
      onePiecePossible && (!separatesPossible || rng() < pool.onePiece.length / (pool.onePiece.length + Math.sqrt(separatesWeight)))
    if (useOnePiece) add('onePiece')
    else if (separatesPossible) {
      if (!has('top')) add('top')
      if (!has('bottom')) add('bottom')
    } else return null
  }

  const addFrom = (list: Item[]) => {
    const choice = pick(
      list.filter((p) => !out.includes(p)),
      rng,
    )
    if (choice) out.push(choice)
  }
  const hasRole = (r: string) => out.some((p) => role(p) === r)

  if (!has('shoes')) add('shoes')
  if (!has('layer') && rng() < LAYER_CHANCE[weather]) add('layer')
  // Cold: a coat over a jacket (not a rain jacket) or a cardigan, now and then.
  const underCoat = out.some((p) => role(p) === 'Cardigan' || (role(p) === 'Jacket' && !(p.type === 'Jackets' && kindOf(p) === 'Rain')))
  if (weather === 'Cold' && underCoat && !hasRole('Coat') && rng() < 0.5) addFrom(pool.layer.filter((p) => role(p) === 'Coat'))
  // A shirt worn open over a T-shirt or top, when no cardigan or jacket is on.
  const { base, open } = tops(out)
  if (weather !== 'Hot' && base && !open && UNDER_OPEN_SHIRT.has(role(base)) && !hasRole('Cardigan') && !hasRole('Jacket') && rng() < 0.25) {
    addFrom(pool.top.filter((p) => role(p) === 'Shirt'))
  }

  const legsShow = out.some((p) => p.type === 'Skirts' || p.type === 'Shorts' || p.type === 'Dresses')
  const mini = out.some((p) => kindOf(p) === 'Mini')
  const legwearChance = weather === 'Any' ? 0.3 : mini ? 0.75 : 0.5
  if (!has('legwear') && legsShow && (weather === 'Cold' || weather === 'Mild' || weather === 'Any') && rng() < legwearChance) add('legwear')

  const wanted = Math.floor(rng() * (MAX_ACCESSORIES[weather] + 1))
  for (let n = out.filter((p) => slotOf(p) === 'accessory').length; n < wanted; n++) {
    const types = new Set(out.map((p) => p.type))
    const choice = pick(
      pool.accessory.filter((p) => !types.has(p.type) && !(weather === 'Hot' && p.type === 'Scarves')),
      rng,
    )
    if (!choice) break
    out.push(choice)
  }
  return out
}

export interface GenerateOptions {
  /** Pieces that must stay, such as locked ones or the starting piece. */
  fixed?: Item[]
  /** Outfit keys the user said no to. */
  disliked?: Set<string>
  liked?: Set<string>
  /** Keys to avoid, such as the outfit on screen, so shuffle gives something new. */
  avoid?: Set<string>
  now?: number
  rng?: Rng
  attempts?: number
}

export type GenerateResult = { ok: true; outfit: Scored } | { ok: false; message: string }

/** Build many combinations, score them, and pick randomly among the best few. */
export function generate(items: Item[], settings: OutfitSettings, opts: GenerateOptions = {}): GenerateResult {
  const { fixed = [], disliked = new Set(), liked, avoid = new Set(), now = Date.now(), rng = Math.random, attempts = 500 } = opts
  const fixedIds = new Set(fixed.map((f) => f.id))
  const usable = eligible(items, settings).filter((i) => !fixedIds.has(i.id))
  const pool = Object.fromEntries(SLOT_ORDER.map((s) => [s, usable.filter((i) => slotOf(i) === s)])) as Record<Slot, Item[]>

  const problem = missingMessage(pool, fixed, settings)
  if (problem) return { ok: false, message: problem }

  const seen = new Map<string, Scored>()
  for (let i = 0; i < attempts; i++) {
    const pieces = buildOne(pool, fixed, settings.weather, rng)
    if (!pieces) continue
    // Locked pieces may already layer oddly; otherwise keep only combinations people wear.
    if (!layersWork(pieces) && layersWork(fixed)) continue
    const key = outfitKey(pieces.map((p) => p.id))
    if (seen.has(key) || disliked.has(key)) continue
    seen.set(key, scoreOutfit(pieces, { settings, now, liked }))
  }
  const ranked = [...seen.entries()].filter(([k]) => !avoid.has(k)).map(([, v]) => v)
  if (!ranked.length) {
    const fallback = [...seen.values()]
    if (fallback.length) return { ok: true, outfit: fallback[0] }
    return { ok: false, message: 'No new combinations left with these settings. Try other settings or add more clothes.' }
  }
  ranked.sort((a, b) => b.score - a.score)
  const best = ranked.slice(0, 5).filter((o) => o.score >= ranked[0].score - 12)
  return { ok: true, outfit: best[Math.floor(rng() * best.length)] }
}

function tagHint(s: OutfitSettings): string {
  const tags = [s.weather ? `${s.weather} warmth` : null, s.occasion].filter(Boolean)
  return tags.length ? `Tag more clothes with ${tags.join(' and ')}, or change the settings.` : 'Add and tag more clothes.'
}

function missingMessage(pool: Record<Slot, Item[]>, fixed: Item[], s: OutfitSettings): string | null {
  const fixedSlots = new Set(fixed.map((f) => slotOf(f)))
  if (fixedSlots.has('onePiece')) return null
  const tops = pool.top.length + (fixedSlots.has('top') ? 1 : 0)
  const bottoms = pool.bottom.length + (fixedSlots.has('bottom') ? 1 : 0)
  if ((tops && bottoms) || (pool.onePiece.length && !fixedSlots.has('top') && !fixedSlots.has('bottom'))) return null

  const when = [s.weather ? `${lower(s.weather)} weather` : null, s.occasion ? lower(s.occasion) : null].filter(Boolean).join(', ') || 'these settings'
  const missing = !tops && !bottoms ? 'tops and bottoms' : !tops ? 'tops' : 'bottoms'
  const extra = s.comfy ? ' Turning off Comfy only may help.' : ''
  return `Not enough clothes for ${when}: no ${missing}${pool.onePiece.length ? '' : ' or dresses'} fit. ${tagHint(s)}${extra}`
}

// Swap

export interface Alternative {
  item: Item
  outfit: Scored
  /** Why this piece works, in a few words. */
  why: string
}

/** Other pieces for one slot, best match first. */
export function alternatives(items: Item[], current: Item[], replace: Item, settings: OutfitSettings, now = Date.now()): Alternative[] {
  const slot = slotOf(replace)
  const rest = current.filter((p) => p.id !== replace.id)
  const restTypes = new Set(rest.map((p) => p.type))
  const options = eligible(items, settings).filter(
    (i) =>
      slotOf(i) === slot &&
      !current.some((p) => p.id === i.id) &&
      (slot !== 'accessory' || !restTypes.has(i.type)) &&
      layersWork([...rest, i]),
  )
  return options
    .map((item) => {
      const outfit = scoreOutfit([...rest, item], { settings, now })
      const days = daysUnworn(item, now)
      const unworn = days >= 21 ? (item.lastWorn ? `not worn in ${unwornText(days)}` : 'not worn yet') : ''
      return { item, outfit, why: [outfit.title, unworn].filter(Boolean).join('; ') }
    })
    .sort((a, b) => b.outfit.score - a.outfit.score)
}
