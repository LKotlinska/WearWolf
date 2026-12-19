// Colour naming and detection. Pure functions so they can be unit tested.

import { familyOf } from './tags'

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
  return nameLch(L, C, h)
}

function nameLch(L: number, C: number, h: number): string {
  return shadeOf(familyLch(L, C, h), L, C, h)
}

/** The basic colour (family) of a clear colour. */
function familyLch(L: number, C: number, h: number): string {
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

/** Pick the shade within a family by lightness, softness and hue. */
function shadeOf(family: string, L: number, C: number, h: number): string {
  // Greyish mid browns fall between brown, beige and orange.
  if (h >= 20 && h < 100 && C >= 9 && C < 15 && L >= 40 && L < 58) return 'Taupe'
  switch (family) {
    case 'White':
      return h >= 50 && h < 115 && C >= 4 ? 'Cream' : 'White'
    case 'Grey':
      return L < 40 ? 'Charcoal' : 'Grey'
    case 'Beige':
      if (L >= 85) return 'Cream'
      if (C >= 25) return 'Camel'
      if (h >= 85 && C >= 12 && L < 75) return 'Khaki'
      if (h < 65 && C >= 15) return 'Nude'
      return 'Beige'
    case 'Brown':
      if (C >= 40 && h < 55 && L >= 40) return 'Rust'
      return L >= 45 && C >= 25 ? 'Camel' : 'Brown'
    case 'Red':
      return L < 35 ? 'Burgundy' : 'Red'
    case 'Pink':
      return L >= 82 ? 'Light pink' : 'Pink'
    case 'Orange':
      if (L < 55) return 'Rust'
      return C < 45 ? 'Camel' : 'Orange'
    case 'Yellow':
      return L < 75 ? 'Mustard' : 'Yellow'
    case 'Green':
      if (h < 130 && L < 60) return 'Olive'
      if (L > 75) return 'Mint'
      if (h >= 175) return 'Teal'
      return L < 40 ? 'Forest green' : 'Green'
    case 'Blue':
      if (L < 30) return 'Navy'
      if (h < 215 && L < 60) return 'Teal'
      return L > 68 ? 'Light blue' : 'Blue'
    case 'Purple':
      return L > 65 ? 'Lilac' : 'Purple'
  }
  return family
}

// Detection from photos

interface Lab {
  L: number
  a: number
  b: number
}

function toLab(r: number, g: number, b: number): Lab {
  const { L, C, h } = rgbToLch(r, g, b)
  const rad = (h * Math.PI) / 180
  return { L, a: C * Math.cos(rad), b: C * Math.sin(rad) }
}

const chromaOf = (p: Lab) => Math.hypot(p.a, p.b)
function hueOf(p: Lab) {
  const h = (Math.atan2(p.b, p.a) * 180) / Math.PI
  return h < 0 ? h + 360 : h
}
const dist = (p: Lab, q: Lab) => Math.hypot(p.L - q.L, p.a - q.a, p.b - q.b)

/**
 * Name the average colour of a part of a garment. Phone photos record soft colours
 * (cream, beige, pastels) with very little chroma, so below 12 the hue decides,
 * with only a small margin for grey.
 */
export function nameSoftColour(p: Lab): string {
  const C = chromaOf(p)
  const h = hueOf(p)
  const L = p.L
  if (L > 92 && C < 12) return h >= 50 && h < 115 && C >= 4 ? 'Cream' : 'White'
  const cool = h >= 150 && h < 300
  // Pale cool colours (pastel blue) show as little as C 3, but in dark colours that much is just charcoal.
  if (C < (cool ? (L < 45 ? 3 : 1.8) : 3) || (L < 12 && C < 6)) {
    if (L < 24) return 'Black'
    if (L > 82) return 'White'
    return L < 40 ? 'Charcoal' : 'Grey'
  }
  if (C < 12) {
    if (h >= 20 && h < 100) {
      if (L >= 82) return 'Cream'
      if (L >= 58) return h >= 85 && C >= 7 ? 'Khaki' : 'Beige'
      if (L >= 40 && C < 5) return 'Taupe'
      return 'Brown'
    }
    if (h < 20 || h >= 300) {
      if (L < 30) return 'Brown'
      if (h >= 300) return L >= 65 ? 'Lilac' : 'Purple'
      if (L >= 75) return 'Light pink'
      return L >= 58 ? 'Pink' : 'Brown'
    }
    if (h < 170) {
      if (L >= 75) return 'Mint'
      if (h < 135) return 'Olive'
      return L < 35 ? 'Forest green' : 'Green'
    }
    if (h < 290) {
      if (L < 35) return 'Navy'
      return L >= 55 ? 'Light blue' : 'Blue'
    }
    return L >= 65 ? 'Lilac' : 'Purple'
  }
  return nameLch(L, C, h)
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

/**
 * Detect the main colour and up to two accents from RGBA pixels (a small, about 64 px, copy of the photo).
 *
 * 1. Background: flood fill from the edges through smooth, calm areas, such as a wall, door or bed.
 * 2. A light, calm background is taken as white: its colour cast is removed and dim photos are lifted.
 * 3. The garment's pixels are grouped into four colour clusters, which averages out knit texture and noise.
 * 4. Clusters that are only a lighter or darker shade of another (folds, shadows) are merged into it.
 * 5. Each cluster is named; the biggest is the main colour, others of at least 15% are accents.
 *    Pixels near the centre count more, since the garment is usually centred.
 */
export function detectColours(data: Uint8ClampedArray, width: number, height: number): string[] {
  const w = width
  const h = height
  const lab: (Lab | null)[] = []
  for (let i = 0; i < w * h; i++) lab.push(data[i * 4 + 3] < 128 ? null : toLab(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]))

  // 1. Background
  const isBg = new Uint8Array(w * h)
  const stack: number[] = []
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x)
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1)
  for (const i of stack) if (lab[i]) isBg[i] = 1
  while (stack.length) {
    const i = stack.pop()!
    const x = i % w
    const y = (i - x) / w
    const next = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]
    for (const j of next) {
      if (j < 0 || isBg[j] || !lab[j]) continue
      if (dist(lab[i]!, lab[j]!) < 3.5 && chromaOf(lab[j]!) < 14) {
        isBg[j] = 1
        stack.push(j)
      }
    }
  }
  const bgPixels = lab.filter((p, i) => p && isBg[i]) as Lab[]
  const fgCount = lab.filter((p, i) => p && !isBg[i]).length
  const hasBg = bgPixels.length > w * h * 0.15 && fgCount > w * h * 0.08
  const bg: Lab | null = hasBg
    ? { L: median(bgPixels.map((p) => p.L)), a: median(bgPixels.map((p) => p.a)), b: median(bgPixels.map((p) => p.b)) }
    : null

  // 2. White balance and exposure from a light, calm background
  const white = bg && bg.L > 50 && chromaOf(bg) < 10 ? [...bgPixels.map((p) => p.L)].sort((a, b) => a - b)[Math.floor(bgPixels.length * 0.9)] : null
  const lift = white ? Math.min(1.3, Math.max(1, 90 / white)) : 1
  const fix = (p: Lab): Lab => {
    if (!bg || !white) return p
    // A colour cast scales with lightness: dark pixels carry less of it.
    const k = Math.min(1, p.L / bg.L)
    return { L: Math.min(100, p.L * lift), a: p.a - bg.a * k, b: p.b - bg.b * k }
  }

  const cx = (w - 1) / 2
  const cy = (h - 1) / 2
  const maxD = Math.hypot(cx, cy) || 1
  const pts: { p: Lab; wt: number }[] = []
  lab.forEach((p, i) => {
    if (!p || (hasBg && isBg[i])) return
    const x = i % w
    const y = (i - x) / w
    pts.push({ p: fix(p), wt: 1.5 - Math.hypot(x - cx, y - cy) / maxD })
  })
  if (!pts.length) return []

  // 3. Four clusters (k-means), seeded with the most central pixel and then the farthest ones.
  const k = Math.min(4, pts.length)
  const centres: Lab[] = [pts.reduce((m, q) => (q.wt > m.wt ? q : m)).p]
  const nearest = (p: Lab) => Math.min(...centres.map((c) => dist(c, p)))
  while (centres.length < k) centres.push(pts.reduce((m, q) => (nearest(q.p) > nearest(m.p) ? q : m)).p)
  let assign: number[] = []
  for (let it = 0; it < 12; it++) {
    assign = pts.map((q) => {
      let best = 0
      for (let c = 1; c < k; c++) if (dist(q.p, centres[c]) < dist(q.p, centres[best])) best = c
      return best
    })
    for (let c = 0; c < k; c++) {
      let W = 0
      let L = 0
      let a = 0
      let b = 0
      pts.forEach((q, i) => {
        if (assign[i] !== c) return
        W += q.wt
        L += q.wt * q.p.L
        a += q.wt * q.p.a
        b += q.wt * q.p.b
      })
      if (W) centres[c] = { L: L / W, a: a / W, b: b / W }
    }
  }
  const clusters = centres
    .map((c, i) => ({ c, wt: pts.reduce((s, q, j) => s + (assign[j] === i ? q.wt : 0), 0) }))
    .filter((cl) => cl.wt > 0)
    .sort((a, b) => b.wt - a.wt)
  const total = clusters.reduce((s, cl) => s + cl.wt, 0)

  // 4. Merge clusters that are only sensor noise apart, then shades: soft clusters
  //    of the same hue are folds and shadows of one colour.
  const close: { c: Lab; wt: number }[] = []
  for (const cl of clusters) {
    const target = close.find((m) => {
      const d = dist(m.c, cl.c)
      if (d < 12) return true
      // Opposite tints that cancel out are noise on a neutral colour.
      const W = m.wt + cl.wt
      const avg = { L: 0, a: (m.c.a * m.wt + cl.c.a * cl.wt) / W, b: (m.c.b * m.wt + cl.c.b * cl.wt) / W }
      return d < 20 && Math.abs(m.c.L - cl.c.L) < 10 && chromaOf(avg) < 0.5 * Math.min(chromaOf(m.c), chromaOf(cl.c))
    })
    if (!target) {
      close.push({ ...cl })
      continue
    }
    const W = target.wt + cl.wt
    target.c = {
      L: (target.c.L * target.wt + cl.c.L * cl.wt) / W,
      a: (target.c.a * target.wt + cl.c.a * cl.wt) / W,
      b: (target.c.b * target.wt + cl.c.b * cl.wt) / W,
    }
    target.wt = W
  }
  const merged: { c: Lab; wt: number }[] = []
  for (const cl of close) {
    const C = chromaOf(cl.c)
    const target = merged.find((m) => {
      const mc = chromaOf(m.c)
      if (C >= 12 || mc >= 12 || C < 2 || mc < 2) return false
      const dh = Math.abs(hueOf(m.c) - hueOf(cl.c))
      return Math.min(dh, 360 - dh) < 25 && Math.abs(mc - C) < 5
    })
    if (target) target.wt += cl.wt
    else merged.push({ ...cl })
  }

  // 5. Name
  const byName = new Map<string, number>()
  const bgFixed = bg ? fix(bg) : null
  const biggest = merged.reduce((m, c) => (c.wt > m.wt ? c : m))
  for (const m of merged) {
    // Background seen through gaps (between straps, inside a door panel) is not an accent.
    if (bgFixed && m !== biggest && dist(m.c, bgFixed) < 10) continue
    const name = nameSoftColour(m.c)
    byName.set(name, (byName.get(name) ?? 0) + m.wt)
  }
  const ranked = [...byName].sort((a, b) => b[1] - a[1])
  const result = [ranked[0][0]]
  for (const [name, wt] of ranked.slice(1)) {
    if (result.length >= 3) break
    // A lighter or darker shade of a colour already found is shading, not an accent.
    if (result.some((r) => familyOf(r) === familyOf(name))) continue
    if (wt / total >= 0.15) result.push(name)
  }
  return result
}
