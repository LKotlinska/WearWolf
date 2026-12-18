// Tag vocabularies. Built-in lists; users can add their own in Settings.

export const TYPES = [
  'T-shirt', 'Top', 'Blouse', 'Shirt', 'Sweater', 'Hoodie', 'Sweatshirt', 'Cardigan', 'Trousers', 'Jeans', 'Skirt', 'Shorts',
  'Dress', 'Jumpsuit', 'Jacket', 'Coat', 'Shoes', 'Boots', 'Bag', 'Jewellery', 'Scarf', 'Hat', 'Belt', 'Tights',
] as const

export const STYLES = [
  'Casual', 'Simple', 'Cool', 'Cute', 'Playful', 'Romantic', 'Gothic', 'Dark academia', 'Elegant',
  'Glamour', 'Elaborate', 'Eclectic', 'Risqué', 'Vintage', 'Boho', 'Sporty',
] as const

export const OCCASIONS = ['Everyday', 'Work', 'Formal', 'Evening'] as const
export const WARMTH = ['Hot', 'Warm', 'Mild', 'Cold'] as const

export const FABRICS = [
  'Cotton', 'Linen', 'Denim', 'Wool', 'Knit', 'Silk or satin', 'Velvet', 'Lace', 'Sequin', 'Leather',
  'Chiffon', 'Synthetic',
] as const

export const PATTERNS = ['Plain', 'Stripes', 'Checks', 'Floral', 'Dots', 'Lace', 'Animal', 'Graphic'] as const
export const FINISHES = ['Sheer', 'Shimmering'] as const

/** Named colours with a representative swatch, used for detection and display. */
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
