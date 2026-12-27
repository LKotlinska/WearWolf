import { detectColours } from './colours'

const PHOTO_MAX = 1200
const THUMB_MAX = 360
const SAMPLE = 64

async function encode(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality))
  if (blob && blob.type === 'image/webp') return blob
  const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
  if (!jpeg) throw new Error('Could not encode image')
  return jpeg
}

function draw(source: CanvasImageSource, sw: number, sh: number, max: number): HTMLCanvasElement {
  const scale = Math.min(1, max / Math.max(sw, sh))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(sw * scale))
  canvas.height = Math.max(1, Math.round(sh * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is not available')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas
}

export interface ProcessedPhoto {
  photo: Blob
  thumb: Blob
  colours: string[]
}

/** Part of a photo, as fractions of its width and height. */
export interface CropRect {
  x: number
  y: number
  w: number
  h: number
}

export const FULL_CROP: CropRect = { x: 0, y: 0, w: 1, h: 1 }

export function isFullCrop(r: CropRect | undefined): boolean {
  return !r || (r.x <= 0.001 && r.y <= 0.001 && r.w >= 0.999 && r.h >= 0.999)
}

export type CropHandle = 'move' | 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se'
const MIN = 0.1

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** Move a handle by dx, dy (fractions of the photo), keeping the box inside the photo and at least MIN in size. */
export function dragCrop(r: CropRect, handle: CropHandle, dx: number, dy: number): CropRect {
  if (handle === 'move') return { ...r, x: clamp(r.x + dx, 0, 1 - r.w), y: clamp(r.y + dy, 0, 1 - r.h) }
  let { x, y } = r
  let right = r.x + r.w
  let bottom = r.y + r.h
  if (handle.includes('w')) x = clamp(x + dx, 0, right - MIN)
  if (handle.includes('e')) right = clamp(right + dx, x + MIN, 1)
  if (handle.includes('n')) y = clamp(y + dy, 0, bottom - MIN)
  if (handle.includes('s')) bottom = clamp(bottom + dy, y + MIN, 1)
  return { x, y, w: right - x, h: bottom - y }
}

/**
 * Decode a photo, turned upright. Some phones' browsers can't decode certain photos with
 * createImageBitmap but can show them in an <img>, so that is the fallback.
 */
async function decode(file: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch (first) {
    const url = URL.createObjectURL(file)
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      return await createImageBitmap(img)
    } catch {
      throw first
    } finally {
      URL.revokeObjectURL(url)
    }
  }
}

/** Resize a photo, make a thumbnail and detect its colours, all on the phone. Optionally crop it first. */
export async function processPhoto(file: Blob, crop?: CropRect): Promise<ProcessedPhoto> {
  const full = await decode(file)
  let bitmap = full
  if (crop && !isFullCrop(crop)) {
    const sx = Math.round(crop.x * full.width)
    const sy = Math.round(crop.y * full.height)
    const sw = Math.max(1, Math.round(crop.w * full.width))
    const sh = Math.max(1, Math.round(crop.h * full.height))
    try {
      bitmap = await createImageBitmap(full, sx, sy, sw, sh)
    } finally {
      full.close()
    }
  }
  try {
    const { width, height } = bitmap
    const photo = await encode(draw(bitmap, width, height, PHOTO_MAX), 0.85)
    const thumb = await encode(draw(bitmap, width, height, THUMB_MAX), 0.8)

    const sample = draw(bitmap, width, height, SAMPLE)
    const ctx = sample.getContext('2d')!
    const { data } = ctx.getImageData(0, 0, sample.width, sample.height)
    const colours = detectColours(data, sample.width, sample.height)
    return { photo, thumb, colours }
  } finally {
    bitmap.close()
  }
}
