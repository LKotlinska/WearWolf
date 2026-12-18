import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// The SVG is already a full dark square with the mark inside the maskable
// safe zone, so no extra padding is needed.
export default defineConfig({
  preset: {
    ...minimal2023Preset,
    transparent: { ...minimal2023Preset.transparent, padding: 0 },
    maskable: { ...minimal2023Preset.maskable, padding: 0, resizeOptions: { background: '#2F5D50' } },
    apple: { ...minimal2023Preset.apple, padding: 0, resizeOptions: { background: '#2F5D50' } },
  },
  images: ['public/icon.svg'],
})
