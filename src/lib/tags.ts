// Tag vocabularies. Built-in lists; users can add their own in Settings.

/** Items are grouped in three sections, each with its own categories. */
export const SECTIONS = ['Clothing', 'Shoes', 'Accessories'] as const
export type Section = (typeof SECTIONS)[number]

/** An optional sub-category. The noun names the item, as in "Black heels" or "Navy midi skirt". */
export interface Subtype {
  label: string
  noun: string
}

export interface Category {
  label: string
  section: Section
  /** Names one item of this category when it has no sub-category, as in "Cream sweater". */
  noun: string
  subs: Subtype[]
}

const sub = (label: string, noun = label.toLowerCase()): Subtype => ({ label, noun })
const lengths = (noun: string) => ['Maxi', 'Midi', 'Mini'].map((l) => sub(l, `${l.toLowerCase()} ${noun}`))
const cat = (section: Section, label: string, noun: string, subs: Subtype[] = []): Category => ({ label, section, noun, subs })

/** Built-in categories, in the order they are offered. Category labels are what Item.type holds. */
export const CATEGORIES: Category[] = [
  cat('Clothing', 'Jackets', 'jacket', [sub('Leather', 'leather jacket'), sub('Denim', 'denim jacket'), sub('Bomber', 'bomber jacket'), sub('Rain', 'rain jacket')]),
  cat('Clothing', 'Coats', 'coat', [sub('Wool', 'wool coat'), sub('Trench', 'trench coat'), sub('Puffer', 'puffer coat')]),
  cat('Clothing', 'Blazers & Cardigans', 'layer', [sub('Blazer'), sub('Cardigan')]),
  cat('Clothing', 'T-shirts & Tops', 'top', [sub('T-shirts', 'T-shirt'), sub('Tops', 'top'), sub('Long-sleeved', 'long-sleeved top')]),
  cat('Clothing', 'Shirts & Blouses', 'shirt', [sub('Shirt'), sub('Blouse')]),
  cat('Clothing', 'Knitwear', 'sweater'),
  cat('Clothing', 'Sweatshirts & Hoodies', 'sweatshirt'),
  cat('Clothing', 'Dresses', 'dress', lengths('dress')),
  cat('Clothing', 'Skirts', 'skirt', lengths('skirt')),
  cat('Clothing', 'Trousers', 'trousers', [
    sub('Tailored', 'tailored trousers'), sub('Leggings'), sub('Cargo', 'cargo trousers'), sub('Leather', 'leather trousers'), sub('Joggers'),
  ]),
  cat('Clothing', 'Jeans', 'jeans', [
    sub('Wide leg', 'wide-leg jeans'), sub('Relaxed', 'relaxed jeans'), sub('Straight & regular', 'straight jeans'),
    sub('Baggy & loose', 'baggy jeans'), sub('Skinny', 'skinny jeans'), sub('Mom jeans'),
  ]),
  cat('Clothing', 'Shorts', 'shorts'),
  cat('Clothing', 'Tights', 'tights'),
  cat('Clothing', 'Jumpsuits', 'jumpsuit'),
  cat('Shoes', 'Sneakers', 'sneakers'),
  cat('Shoes', 'Boots', 'boots'),
  cat('Shoes', 'Flats', 'flats'),
  cat('Shoes', 'Heels', 'heels'),
  cat('Shoes', 'Sandals', 'sandals'),
  cat('Shoes', 'Loafers', 'loafers'),
  cat('Accessories', 'Earrings', 'earrings'),
  cat('Accessories', 'Necklaces', 'necklace'),
  cat('Accessories', 'Bracelets', 'bracelet'),
  cat('Accessories', 'Rings', 'ring'),
  cat('Accessories', 'Belts', 'belt'),
  cat('Accessories', 'Bags', 'bag'),
  cat('Accessories', 'Scarves', 'scarf'),
  cat('Accessories', 'Hats', 'hat'),
]

const BY_LABEL = new Map(CATEGORIES.map((c) => [c.label, c]))
export const TYPES: readonly string[] = CATEGORIES.map((c) => c.label)

export function categoryOf(type: string): Category | undefined {
  return BY_LABEL.get(type)
}

/** A built-in category's section; undefined for custom ones (their section is kept with the custom tag). */
export function sectionOf(type: string): Section | undefined {
  return BY_LABEL.get(type)?.section
}

/** The sub-categories a category can have; none for custom categories. */
export function subtypesOf(type: string): string[] {
  return (BY_LABEL.get(type)?.subs ?? []).map((s) => s.label)
}

/** The sub-category's noun, or undefined when it has none or it doesn't belong to the category. */
export function subtypeNoun(type: string, subtype: string | undefined): string | undefined {
  return subtype ? BY_LABEL.get(type)?.subs.find((s) => s.label === subtype)?.noun : undefined
}

/** What one item of a category is called, such as "sweater" for Knitwear; custom ones in lower case. */
export function categoryNoun(type: string): string {
  return BY_LABEL.get(type)?.noun ?? type.toLowerCase()
}

/**
 * Old types and kinds, mapped to the categories that replaced them. A missing entry for a kind means
 * "no sub-category"; a category of '' sends the item back to To tag.
 */
const OLD_TYPES: Record<string, { type: string; kinds?: Record<string, string>; kind?: string }> = {
  'T-shirt': { type: 'T-shirts & Tops', kind: 'T-shirts' },
  Top: { type: 'T-shirts & Tops', kind: 'Tops' },
  Shirt: { type: 'Shirts & Blouses', kind: 'Shirt' },
  Blouse: { type: 'Shirts & Blouses', kind: 'Blouse' },
  Sweater: { type: 'Knitwear' },
  Hoodie: { type: 'Sweatshirts & Hoodies' },
  Sweatshirt: { type: 'Sweatshirts & Hoodies' },
  Cardigan: { type: 'Blazers & Cardigans', kind: 'Cardigan' },
  Jacket: { type: 'Jackets', kinds: { 'Denim jacket': 'Denim', 'Leather jacket': 'Leather', Bomber: 'Bomber', 'Rain jacket': 'Rain' } },
  Coat: { type: 'Coats', kinds: { 'Wool coat': 'Wool', Trench: 'Trench', Puffer: 'Puffer' } },
  // Trousers is also a new category: its new sub-categories map to themselves, so this can run twice.
  Trousers: { type: 'Trousers', kinds: { Tailored: 'Tailored', Cargo: 'Cargo', Leggings: 'Leggings', Leather: 'Leather', Joggers: 'Joggers' } },
  Skirt: { type: 'Skirts', kinds: { Mini: 'Mini', Midi: 'Midi', Maxi: 'Maxi' } },
  Dress: { type: 'Dresses', kinds: { Mini: 'Mini', Midi: 'Midi', Maxi: 'Maxi' } },
  Jumpsuit: { type: 'Jumpsuits' },
  Shoes: { type: '' },
  Boots: { type: 'Boots' },
  Bag: { type: 'Bags' },
  Scarf: { type: 'Scarves' },
  Hat: { type: 'Hats' },
  Belt: { type: 'Belts' },
  Jewellery: { type: '' },
}
const OLD_SHOES: Record<string, string> = {
  Trainers: 'Sneakers', Heels: 'Heels', Flats: 'Flats', Loafers: 'Loafers', Sandals: 'Sandals', Boots: 'Boots', 'Ankle boots': 'Boots',
}

/** Map an item from the old flat types to the categories. New and custom categories pass through. */
export function migrateType<T extends { type: string; subtype?: string }>(item: T): T {
  if (item.type === 'Jacket' && item.subtype === 'Blazer') return { ...item, type: 'Blazers & Cardigans', subtype: 'Blazer' }
  if (item.type === 'Shoes') {
    const type = OLD_SHOES[item.subtype ?? ''] ?? ''
    return { ...item, type, subtype: '' }
  }
  const old = OLD_TYPES[item.type]
  if (!old) return item
  const subtype = old.kind ?? old.kinds?.[item.subtype ?? ''] ?? ''
  return { ...item, type: old.type, subtype }
}

export const STYLES = [
  'Artsy', 'Ballerina', 'Basic', 'Beach', 'Biker', 'Boho', 'Business casual', 'Casual', 'Comfy', 'Cottagecore',
  'Dark Academia', 'Eclectic', 'Edgy', 'Elegant', 'Ethereal', 'Feminine', 'Folk', 'Formal', 'Fun', 'Glamorous',
  'Goth', 'Grunge', 'Hipster', 'Minimalist', 'Modest', 'Prairie', 'Punk', 'Romantic', 'Sporty', 'Street',
  'Traditional', 'Vintage',
] as const

/** Styles from the first style list, mapped to the current one. */
export const RENAMED_STYLES: Record<string, string> = {
  Simple: 'Minimalist',
  Cool: 'Edgy',
  Cute: 'Feminine',
  Playful: 'Fun',
  Gothic: 'Goth',
  'Dark academia': 'Dark Academia',
  Glamour: 'Glamorous',
  Elaborate: 'Glamorous',
}

/** Rename old styles and drop duplicates, keeping the order. */
export function migrateStyles(styles: string[]): string[] {
  return [...new Set(styles.map((s) => RENAMED_STYLES[s] ?? s))]
}

export const OCCASIONS = ['Everyday', 'Work', 'Formal', 'Evening'] as const
export const WARMTH = ['Hot', 'Warm', 'Mild', 'Cold'] as const

export const FABRICS = [
  'Cotton', 'Linen', 'Denim', 'Wool', 'Knit', 'Silk or satin', 'Velvet', 'Lace', 'Sequin', 'Leather',
  'Chiffon', 'Synthetic',
] as const

export const PATTERNS = ['Plain', 'Stripes', 'Checks', 'Floral', 'Dots', 'Lace', 'Animal', 'Graphic'] as const
export const FINISHES = ['Sheer', 'Shimmering'] as const

/**
 * Named colours with a swatch for display (a CSS background: a hex colour or, for Mix, a gradient).
 * The twelve basic colours come first, so they show before the list folds; shades follow.
 */
export const COLOURS: Record<string, string> = {
  Black: '#1C1F21',
  White: '#F7F7F5',
  Grey: '#9EA3A6',
  Brown: '#6B4430',
  Beige: '#D8C8AA',
  Red: '#A8282E',
  Pink: '#E59AB0',
  Orange: '#D9792B',
  Yellow: '#E3C042',
  Green: '#3F6E4E',
  Blue: '#3B5F9E',
  Purple: '#6D4C8E',
  // Wardrobe neutrals
  Cream: '#F1E9D2',
  Camel: '#B8875A',
  Navy: '#222F4A',
  Olive: '#6B6A3A',
  Charcoal: '#45484B',
  // Light shades
  'Light blue': '#A9C6E3',
  Mint: '#B5DCC5',
  Lilac: '#BFA8D6',
  'Light pink': '#F2CAD3',
  // Deep shades
  Burgundy: '#6A1F2B',
  Rust: '#A4502A',
  Teal: '#2E6F73',
  'Forest green': '#2A4632',
  Mustard: '#C99A2E',
  // Skin and nude tones
  Nude: '#DDB9A0',
  Taupe: '#8C7B6D',
  Khaki: '#B3A27A',
  Gold: '#C2A04A',
  Silver: '#BFC4C7',
  // Several colours at once, for prints and patchwork. Never detected from photos.
  Mix: 'conic-gradient(#A8282E, #E3C042, #3F6E4E, #3B5F9E, #6D4C8E, #A8282E)',
}
export const COLOUR_NAMES = Object.keys(COLOURS)

/** Groups that users can extend with their own tags. */
export type CustomGroup = 'Style' | 'Fabric' | 'Type'
export const CUSTOM_GROUPS: CustomGroup[] = ['Style', 'Fabric', 'Type']

export const BUILT_IN: Record<CustomGroup, readonly string[]> = {
  Style: STYLES,
  Fabric: FABRICS,
  Type: TYPES,
}

/** The basic colour each shade belongs to. Basic colours, Gold, Silver and Mix are their own family. */
export const COLOUR_FAMILY: Record<string, string> = {
  Cream: 'White',
  Charcoal: 'Grey',
  Camel: 'Brown',
  Taupe: 'Brown',
  Khaki: 'Beige',
  Nude: 'Beige',
  Navy: 'Blue',
  'Light blue': 'Blue',
  Teal: 'Blue',
  Mint: 'Green',
  Olive: 'Green',
  'Forest green': 'Green',
  Burgundy: 'Red',
  'Light pink': 'Pink',
  Rust: 'Orange',
  Mustard: 'Yellow',
  Lilac: 'Purple',
}
export const familyOf = (colour: string) => COLOUR_FAMILY[colour] ?? colour
