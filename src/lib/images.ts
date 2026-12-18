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

/** Resize a photo, make a thumbnail and detect its colours, all on the phone. */
export async function processPhoto(file: Blob): Promise<ProcessedPhoto> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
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
