// Tag vocabularies. Built-in lists; users can add their own in Settings.

export const TYPES = [
  'T-shirt', 'Top', 'Blouse', 'Shirt', 'Sweater', 'Hoodie', 'Sweatshirt', 'Cardigan', 'Trousers', 'Jeans', 'Skirt', 'Shorts',
  'Dress', 'Jumpsuit', 'Jacket', 'Coat', 'Shoes', 'Bag', 'Jewellery', 'Scarf', 'Hat', 'Belt', 'Tights',
] as const

/** An optional finer kind of a type. The noun names the item, as in "Black heels" or "Navy midi skirt". */
export interface Subtype {
  label: string
  noun: string
}

const sub = (label: string, noun = label.toLowerCase()): Subtype => ({ label, noun })
const lengths = (type: string) => ['Mini', 'Midi', 'Maxi'].map((l) => sub(l, `${l.toLowerCase()} ${type}`))

export const SUBTYPES: Record<string, Subtype[]> = {
  Shoes: [sub('Trainers'), sub('Heels'), sub('Flats'), sub('Loafers'), sub('Sandals'), sub('Boots'), sub('Ankle boots')],
  Jacket: [sub('Blazer'), sub('Denim jacket'), sub('Leather jacket'), sub('Bomber', 'bomber jacket'), sub('Rain jacket')],
  Coat: [sub('Wool coat'), sub('Trench', 'trench coat'), sub('Puffer', 'puffer coat')],
  Sweater: [sub('Crew neck', 'crew-neck sweater'), sub('V-neck', 'V-neck sweater'), sub('Turtleneck')],
  Top: [sub('Tank top'), sub('Crop top'), sub('Bodysuit')],
  Skirt: lengths('skirt'),
  Dress: lengths('dress'),
  Trousers: [sub('Tailored', 'tailored trousers'), sub('Wide-leg', 'wide-leg trousers'), sub('Cargo', 'cargo trousers'), sub('Leggings')],
}

/** The kinds a type can have; none for custom types. */
export function subtypesOf(type: string): string[] {
  return (SUBTYPES[type] ?? []).map((s) => s.label)
}

/** The kind's noun, or undefined when it has none or the kind doesn't belong to the type. */
export function subtypeNoun(type: string, subtype: string | undefined): string | undefined {
  return subtype ? SUBTYPES[type]?.find((s) => s.label === subtype)?.noun : undefined
}

/** Boots used to be a type of their own; they are now a kind of shoes. */
export function migrateType<T extends { type: string; subtype?: string }>(item: T): T {
  if (item.type === 'Boots') return { ...item, type: 'Shoes', subtype: item.subtype || 'Boots' }
  return item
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
