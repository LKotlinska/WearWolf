/** Simple line drawings for each built-in category, in the same 24 px stroke style as Icon. */
const SHIRT_BODY = 'M8 4 3.5 6.5 5 10l2-1v11h10V9l2 1 1.5-3.5L16 4'
const LONG_BODY = 'M8 4 4 6l-1.5 13h3L7 10v10h10V10l1.5 9h3L20 6l-4-2'

const PATHS: Record<string, string> = {
  Jackets: 'M8 3 4 5l-1.5 14h3L7 9v12h4V7 M16 3l4 2 1.5 14h-3L17 9v12h-4V7 M8 3l3 4 M16 3l-3 4',
  Coats: 'M8 2 4 4.5 2.5 17h3L7 8v14h10V8l1.5 9h3L20 4.5 16 2 M8 2l4 6 4-6 M12 8v14 M9.5 13v.01 M14.5 13v.01',
  'Blazers & Cardigans': 'M8 3 4 5l-1.5 14h3L7 9v12h10V9l1.5 10h3L20 5l-4-2-4 8Z M12 11v10 M14.5 15h1',
  'T-shirts & Tops': `${SHIRT_BODY} M8 4c.5 1.5 2 2.5 4 2.5S15.5 5.5 16 4`,
  'Shirts & Blouses': `${SHIRT_BODY} M8 4l4 3.5L16 4 M12 7.5V20`,
  Knitwear: `${LONG_BODY} M8 4c.5 1.5 2 2.5 4 2.5S15.5 5.5 16 4 M7 17.5h10`,
  'Sweatshirts & Hoodies': `${LONG_BODY} M8.5 4.5a3.5 3 0 0 0 7 0 M11 8v3 M13 8v3 M9 15h6v3H9Z`,
  Dresses: 'M9.5 3v4L6 21h12L14.5 7V3 M9.5 7h5',
  Skirts: 'M7 5h10l3 15H4Z M7 8h10',
  Trousers: 'M6 3h12l1 18h-5l-2-12-2 12H5Z M6 6h12',
  Jeans: 'M6 3h12l1 18h-5l-2-12-2 12H5Z M6 6h12 M8 6c0 2 1 3 2.5 3 M16 6c0 2-1 3-2.5 3',
  Shorts: 'M5 5h14l1 10h-6l-2-5-2 5H4Z M5 8h14',
  Tights: 'M7 3h10v7l-1 11h-3l-1-9-1 9H8L7 10Z M7 6h10',
  Jumpsuits: 'M8 3v5L7 10l1 11h3.5l.5-8 .5 8H16l1-11-1-2V3 M8 8h8',
  Sneakers: 'M3 17v-6l4-1 3 3h4l7 3v2H3Z M3 17h18 M9 12l1.5-1.5 M11 13l1.5-1.5',
  Boots: 'M8 3h6v10l6 3v4H8Z M8 17h12',
  Flats: 'M3 16c0-3 3-4 6-4h4c3 0 8 1 8 4v1H3Z M9 12c1 1.5 3 1.5 4 0',
  Heels: 'M3 9c2 0 3.5 1 5 3l4 4h7.5a1.5 1.5 0 0 1 0 3H8 M3 9v11 M3 15h5',
  Sandals: 'M4 18h16 M4 18c0-2 1-3 3-3h10c2 0 3 1 3 3 M8 15l2-5 M16 15l-2-5 M10 10h4',
  Loafers: 'M3 17v-3c0-2 2-3 4-3h6c4 0 8 2 8 5v1H3Z M3 17h18 M9 11v2h5v-2',
  Earrings: 'M8 3v3 M16 3v3 M8 6l-2 5 2 3 2-3Z M16 6l-2 5 2 3 2-3Z',
  Necklaces: 'M5 3c0 6 3 10 7 10s7-4 7-10 M12 13v2 M12 15l-2 3 2 3 2-3Z',
  Bracelets: 'M4 12a8 4 0 1 0 16 0 8 4 0 1 0-16 0 M6 13.5a6 2.5 0 0 0 12 0',
  Rings: 'M7 15a5 5 0 1 0 10 0 5 5 0 1 0-10 0 M10 6h4l1.5 3-3.5 1-3.5-1Z',
  Belts: 'M2 10h20v4H2Z M9 8h6v8H9Z M12 10v4',
  Bags: 'M5 8h14l-1 12H6Z M9 8V6a3 3 0 0 1 6 0v2',
  Scarves: 'M6 4h12v3c0 2-3 3-6 3S6 9 6 7Z M10 10v11h4V12',
  Hats: 'M3 17h18 M6 17c0-6 2-9 6-9s6 3 6 9 M6 14h12',
}
/** A plain tag for the user's own categories. */
const CUSTOM = 'M3 12V4h8l10 10-7 7Z M7.5 7.5v.01'

export function CategoryIcon({ label, size = 28 }: { label: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[label] ?? CUSTOM} />
    </svg>
  )
}
