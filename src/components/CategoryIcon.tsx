import type { Section } from '../lib/tags'
import { ICON_PATHS } from './categoryIconPaths'

/** The icon for each built-in category; Jackets and Coats share one. Categories missing here use their section's icon. */
const CATEGORY_ICON: Record<string, string> = {
  Jackets: 'jackets-coats',
  Coats: 'jackets-coats',
  'Blazers & Cardigans': 'blazers',
  'T-shirts & Tops': 't-shirts-tops',
  'Shirts & Blouses': 'shirts-blouses',
  Knitwear: 'knitwear',
  'Sweatshirts & Hoodies': 'sweatshirts-hoodies',
  Dresses: 'dresses',
  Skirts: 'skirts',
  Trousers: 'trousers',
  Jeans: 'jeans',
  Shorts: 'shorts',
  Tights: 'tights',
  Jumpsuits: 'jumpsuits',
  Sneakers: 'sneakers',
  Boots: 'boots',
  Flats: 'flats',
  Heels: 'high-heels',
  Sandals: 'sandals',
  Earrings: 'earrings',
  Necklaces: 'necklace',
  Bracelets: 'bracelets',
  Rings: 'rings',
  Belts: 'belts',
}

/** Each section's own icon, also used for categories that have none (Loafers, Bags, custom ones). */
export const SECTION_ICON: Record<Section, string> = {
  Clothing: 'clothing',
  Shoes: 'shoes',
  Accessories: 'accessories',
}

/** A line icon from the WearWolf set. Its shape fills with --ww-icon-fill, if set. */
export function LineIcon({ name, size = 24 }: { name: string; size?: number }) {
  const [shape, lines] = ICON_PATHS[name] ?? ICON_PATHS.clothing
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {shape && <path d={shape} style={{ fill: 'var(--ww-icon-fill, none)' }} />}
      {lines && <path d={lines} />}
    </svg>
  )
}

export function CategoryIcon({ label, section = 'Clothing', size = 28 }: { label: string; section?: Section; size?: number }) {
  return <LineIcon name={CATEGORY_ICON[label] ?? SECTION_ICON[section]} size={size} />
}
