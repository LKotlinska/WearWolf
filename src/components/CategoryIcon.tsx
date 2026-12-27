/**
 * Garment drawings from the WearWolf design canvas (the Garment component): a filled shape in the
 * category's own colour, an outline, and detail lines. Each entry: [shape, detail, handle].
 */
const GARMENTS: Record<string, [string, string, string]> = {
  tee: ['M30 18 L42 13 Q50 22 58 13 L70 18 L87 34 L77 45 L70 39 L70 87 L30 87 L30 39 L23 45 L13 34 Z', 'M42 13 Q50 26 58 13', ''],
  shirt: ['M30 15 L43 11 L50 20 L57 11 L70 15 L84 30 L89 80 L80 82 L72 42 L72 88 L28 88 L28 42 L20 82 L11 80 L16 30 Z', 'M43 11 L47 24 L50 20 L53 24 L57 11 M50 22 L50 88', ''],
  sweater: ['M30 15 L42 12 Q50 19 58 12 L70 15 L84 30 L90 80 L80 83 L72 44 L72 88 L28 88 L28 44 L20 83 L10 80 L16 30 Z', 'M42 12 Q50 23 58 12 M28 82 L72 82 M80 78 L89 76 M11 76 L20 78', ''],
  trousers: ['M30 10 L70 10 L75 90 L57 90 L50 34 L43 90 L25 90 Z', 'M30 17 L70 17 M50 17 L50 34', ''],
  jeans: ['M30 10 L70 10 L75 90 L57 90 L50 34 L43 90 L25 90 Z', 'M30 17 L70 17 M50 17 L50 34 M34 17 Q36 26 44 24 M66 17 Q64 26 56 24', ''],
  skirt: ['M33 20 L67 20 L80 84 L20 84 Z', 'M33 27 L67 27 M44 27 L40 84 M56 27 L60 84', ''],
  dress: ['M38 10 L44 10 Q50 20 56 10 L62 10 L64 36 L81 89 L19 89 L36 36 Z', 'M36 36 L64 36', ''],
  coat: ['M28 12 L43 10 L50 32 L57 10 L72 12 L86 30 L88 86 L78 87 L74 44 L74 92 L26 92 L26 44 L22 87 L12 86 L14 30 Z', 'M43 10 L50 32 L57 10 M50 32 L50 92 M30 62 L40 62 M60 62 L70 62', ''],
  shoes: ['M24 18 L46 18 L48 60 Q70 60 82 72 L82 84 L24 84 Z', 'M24 76 L82 76 M26 26 L46 26', ''],
  bag: ['M22 40 L78 40 L82 86 L18 86 Z', 'M22 52 L78 52', 'M36 40 Q36 16 50 16 Q64 16 64 40'],
  scarf: ['M32 10 L68 10 L64 42 L58 90 L46 90 L50 42 Z', 'M50 42 L64 42 M47 82 L58 82', ''],
  shorts: ['M28 24 L72 24 L78 70 L56 72 L50 44 L44 72 L22 70 Z', 'M28 31 L72 31 M50 31 L50 44', ''],
  jumpsuit: ['M38 8 L46 8 L50 16 L54 8 L62 8 L66 40 L70 92 L54 92 L50 56 L46 92 L30 92 L34 40 Z', 'M34 40 L66 40', ''],
  hoodie: ['M30 18 Q50 2 70 18 L84 30 L90 80 L80 83 L72 44 L72 88 L28 88 L28 44 L20 83 L10 80 L16 30 Z', 'M38 18 Q50 32 62 18 M46 26 L46 38 M54 26 L54 38 M38 64 L62 64 L62 76 L38 76 Z', ''],
  blazer: ['M28 12 L43 10 L50 34 L57 10 L72 12 L86 30 L88 80 L78 81 L74 44 L74 84 L26 84 L26 44 L22 81 L12 80 L14 30 Z', 'M43 10 L46 28 L40 32 L50 54 M57 10 L54 28 L60 32 L50 54 L50 84', ''],
  tights: ['M36 10 L64 10 L66 30 L60 88 L52 90 L50 40 L48 90 L40 88 L34 30 Z', 'M36 16 L64 16', ''],
  sneaker: ['M12 72 L14 50 Q28 50 38 42 L52 40 Q60 56 86 60 Q92 66 88 72 Z', 'M13 66 L89 66 M42 46 L48 52 M47 44 L53 50', ''],
  flats: ['M12 64 Q14 54 28 54 L72 54 Q88 54 88 64 Q88 70 80 70 L20 70 Q12 70 12 64 Z', 'M28 54 Q44 64 60 54', ''],
  heels: ['M12 68 Q12 58 24 56 L44 54 Q62 50 76 30 L85 32 L81 48 L80 90 L74 90 L73 56 Q62 70 46 72 L18 74 Q12 74 12 68 Z', 'M24 56 Q34 62 44 54', ''],
  sandals: ['M12 66 Q12 60 20 60 L80 60 Q88 60 88 66 Q88 72 80 72 L20 72 Q12 72 12 66 Z', '', 'M30 60 Q40 40 50 60 M56 60 Q66 44 76 60'],
  earrings: ['M30 56 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0 M52 56 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0', '', 'M39 28 L39 47 M61 28 L61 47'],
  necklace: ['M43 62 L57 62 L50 76 Z', '', 'M24 18 Q50 84 76 18'],
  bracelets: ['M46 70 L54 70 L54 78 L46 78 Z', '', 'M50 26 a24 24 0 1 0 0.1 0'],
  rings: ['M41 20 L59 20 L55 30 L45 30 Z', '', 'M50 34 a20 20 0 1 0 0.1 0'],
  belt: ['M8 42 L92 42 L92 58 L8 58 Z', 'M60 37 L78 37 L78 63 L60 63 Z M64 50 L84 50 M24 50 h0.1 M34 50 h0.1', ''],
  // Not on the canvas: a brimmed hat drawn in the same style.
  hat: ['M14 70 Q14 62 30 62 L32 40 Q34 26 50 26 Q66 26 68 40 L70 62 Q86 62 86 70 Q86 76 50 76 Q14 76 14 70 Z', 'M31 56 L69 56', ''],
}

/** Each category's drawing and colour, as in the canvas's type picker. */
const CATEGORY_GARMENT: Record<string, [keyof typeof GARMENTS, string]> = {
  Jackets: ['coat', '#B08353'],
  Coats: ['coat', '#6B4430'],
  'Blazers & Cardigans': ['blazer', '#2A2C2E'],
  'T-shirts & Tops': ['tee', '#F4F3EF'],
  'Shirts & Blouses': ['shirt', '#A9C3DB'],
  Knitwear: ['sweater', '#E6DECC'],
  'Sweatshirts & Hoodies': ['hoodie', '#9EA3A6'],
  Dresses: ['dress', '#2F4A3A'],
  Skirts: ['skirt', '#CDB89A'],
  Trousers: ['trousers', '#2A2C2E'],
  Jeans: ['jeans', '#3B5679'],
  Shorts: ['shorts', '#3B5679'],
  Tights: ['tights', '#2A2C2E'],
  Jumpsuits: ['jumpsuit', '#6E6A64'],
  Sneakers: ['sneaker', '#F4F3EF'],
  Boots: ['shoes', '#222426'],
  Flats: ['flats', '#CDB89A'],
  Heels: ['heels', '#A8282E'],
  Sandals: ['sandals', '#B08353'],
  Loafers: ['flats', '#6B4430'],
  Earrings: ['earrings', '#C2A04A'],
  Necklaces: ['necklace', '#C2A04A'],
  Bracelets: ['bracelets', '#BFC4C7'],
  Rings: ['rings', '#C2A04A'],
  Belts: ['belt', '#6B4430'],
  Bags: ['bag', '#B08353'],
  Scarves: ['scarf', '#7A2632'],
  Hats: ['hat', '#CDB89A'],
}

/** A plain tag, in line style, for the user's own categories. */
const CUSTOM = 'M3 12V4h8l10 10-7 7Z M7.5 7.5v.01'

function isDark(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16)
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) < 140
}

export function CategoryIcon({ label, size = 38 }: { label: string; size?: number }) {
  const garment = CATEGORY_GARMENT[label]
  if (!garment) {
    return (
      <svg width={size * 0.7} height={size * 0.7} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={CUSTOM} />
      </svg>
    )
  }
  const [kind, tone] = garment
  const [shape, detail, handle] = GARMENTS[kind]
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="garment">
      <path d={shape} fill={tone} stroke="rgba(28,31,33,0.28)" strokeWidth={1.2} strokeLinejoin="round" />
      {handle && <path d={handle} fill="none" stroke={tone} strokeWidth={4} strokeLinecap="round" />}
      {detail && (
        <path d={detail} fill="none" stroke={isDark(tone) ? 'rgba(255,255,255,0.35)' : 'rgba(28,31,33,0.25)'} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  )
}
