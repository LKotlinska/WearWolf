// Colour naming and detection. Pure functions so they can be unit tested.

export interface Lch {
  L: number
  C: number
  h: number
}

function srgbToLinear(c: number): number {
  const v = c / 255
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
}

/** sRGB (0–255) to CIE LCh(ab), D65. */
export function rgbToLch(r: number, g: number, b: number): Lch {
  const R = srgbToLinear(r)
  const G = srgbToLinear(g)
  const B = srgbToLinear(b)
  const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047
  const y = R * 0.2126 + G * 0.7152 + B * 0.0722
  const z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116)
  const fx = f(x)
  const fy = f(y)
  const fz = f(z)
  const L = 116 * fy - 16
  const a = 500 * (fx - fy)
  const bb = 200 * (fy - fz)
  const C = Math.hypot(a, bb)
  let h = (Math.atan2(bb, a) * 180) / Math.PI
  if (h < 0) h += 360
  return { L, C, h }
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/**
 * Name a colour with one of the wardrobe colour names.
 * Gold and Silver are never detected: they are finishes people pick by hand.
 */
export function nameColour(r: number, g: number, b: number): string {
  const { L, C, h } = rgbToLch(r, g, b)

  if (L > 90 && C < 28) return 'White'
  if (C < 9 || (L < 18 && C < 16)) {
    if (L < 24) return 'Black'
    if (L > 86) return 'White'
    return 'Grey'
  }
  if (h >= 40 && h < 100 && C < 32 && L >= 58) return 'Beige'
  if (h >= 45 && h < 95 && L < 50) return 'Brown'

  if (h >= 345 || h < 20) return L > 62 ? 'Pink' : 'Red'
  if (h < 45) return L > 72 ? 'Pink' : 'Red'
  if (h < 80) return 'Orange'
  if (h < 105) return 'Yellow'
  if (h < 200) return 'Green'
  if (h < 298) return 'Blue'
  // Blue and purple overlap here: saturated or very dark ones read as blue.
  if (h < 312) return C < 95 && L >= 25 ? 'Purple' : 'Blue'
  return 'Purple'
}

function deltaE(a: Lch, b: Lch): number {
  // Euclidean distance in Lab, converted from LCh.
  const ar = (a.h * Math.PI) / 180
  const br = (b.h * Math.PI) / 180
  return Math.hypot(a.L - b.L, a.C * Math.cos(ar) - b.C * Math.cos(br), a.C * Math.sin(ar) - b.C * Math.sin(br))
}

/**
 * Detect the main colour and up to two accents from RGBA pixels.
 * Pixels that match a uniform border (the background) are ignored,
 * and pixels near the centre count more, since the garment is usually centred.
 */
export function detectColours(data: Uint8ClampedArray, width: number, height: number): string[] {
  const px = (x: number, y: number) => {
    const i = (y * width + x) * 4
    return [data[i], data[i + 1], data[i + 2], data[i + 3]] as const
  }

  // Background: the dominant named colour along the border, if it dominates.
  const border = Math.max(1, Math.round(Math.min(width, height) * 0.06))
  const borderCounts = new Map<string, { n: number; L: number; C: number; a: number; b: number }>()
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (x >= border && x < width - border && y >= border && y < height - border) continue
      const [r, g, b, a] = px(x, y)
      if (a < 128) continue
      const name = nameColour(r, g, b)
      const lch = rgbToLch(r, g, b)
      const e = borderCounts.get(name) ?? { n: 0, L: 0, C: 0, a: 0, b: 0 }
      const rad = (lch.h * Math.PI) / 180
      e.n++
      e.L += lch.L
      e.a += lch.C * Math.cos(rad)
      e.b += lch.C * Math.sin(rad)
      borderCounts.set(name, e)
    }
  }
  let bg: Lch | null = null
  const borderTotal = [...borderCounts.values()].reduce((s, e) => s + e.n, 0)
  for (const e of borderCounts.values()) {
    if (borderTotal > 0 && e.n / borderTotal > 0.6) {
      const a = e.a / e.n
      const b = e.b / e.n
      let h = (Math.atan2(b, a) * 180) / Math.PI
      if (h < 0) h += 360
      bg = { L: e.L / e.n, C: Math.hypot(a, b), h }
    }
  }

  const tally = (skipBackground: boolean) => {
    const counts = new Map<string, number>()
    let total = 0
    const cx = (width - 1) / 2
    const cy = (height - 1) / 2
    const maxD = Math.hypot(cx, cy) || 1
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const [r, g, b, a] = px(x, y)
        if (a < 128) continue
        if (skipBackground && bg && deltaE(rgbToLch(r, g, b), bg) < 14) continue
        const w = 1.5 - Math.hypot(x - cx, y - cy) / maxD
        const name = nameColour(r, g, b)
        counts.set(name, (counts.get(name) ?? 0) + w)
        total += w
      }
    }
    return { counts, total }
  }

  let { counts, total } = tally(true)
  const pixelCount = width * height
  // If almost nothing is left, the garment matched the background: count everything.
  if (total < pixelCount * 0.08) ({ counts, total } = tally(false))
  if (total === 0) return []

  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1])
  const result = [ranked[0][0]]
  for (const [name, n] of ranked.slice(1)) {
    if (result.length >= 3) break
    if (n / total >= 0.12) result.push(name)
  }
  return result
}
