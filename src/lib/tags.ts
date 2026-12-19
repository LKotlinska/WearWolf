// Tag vocabularies. Built-in lists; users can add their own in Settings.

export const TYPES = [
  'T-shirt', 'Top', 'Blouse', 'Shirt', 'Sweater', 'Hoodie', 'Sweatshirt', 'Cardigan', 'Trousers', 'Jeans', 'Skirt', 'Shorts',
  'Dress', 'Jumpsuit', 'Jacket', 'Coat', 'Shoes', 'Boots', 'Bag', 'Jewellery', 'Scarf', 'Hat', 'Belt', 'Tights',
] as const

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

/** Named colours with a swatch for display (a CSS background: a hex colour or, for Mix, a gradient). */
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
