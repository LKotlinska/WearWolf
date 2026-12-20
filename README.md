# WearWolf

A personal wardrobe app that hunts down the clothes you forgot you own. Photograph your clothes, tag them, and get
outfit suggestions that favour pieces you haven't worn lately. It is an installable web app (PWA) for Android.
Everything is stored on the phone; nothing is uploaded. The only thing that ever leaves the phone is a rounded
location (about 10 km), and only if you turn on local weather.

## What works now

- Add clothes from the camera, or many photos at once from the gallery. Photos are resized and their colours detected
  on the phone.
- Tag several items together, or one by one, and fix detected colours while tagging. Items missing type, colour, style or warmth wait in "To tag".
- Browse the wardrobe, search, and filter by type, colour, style, occasion, warmth, fabric and pattern. 32 colours:
  12 basic ones plus shades such as navy, cream, olive and burgundy, which also match their basic colour in filters.
- Item detail with "Wore it today", "Mark in laundry" and "Build around this"; edit and delete items.
- Crop a photo in Edit item to frame just the garment. The original is kept, so it can be re-cropped or reset, and
  colours are detected again from the cropped part unless you picked them by hand.
- Create outfit: pick the weather, rain, occasion, a style and "Comfy only", or start from one piece. Everything is
  optional; with no weather picked, warmth is ignored. "Use today's weather here" fills in weather and rain from
  the local forecast ([Open-Meteo](https://open-meteo.com), free, no account).
- Outfit result: tap a piece to swap or lock it, add a layer or accessory, shuffle, save to Favourites, mark every
  piece as worn, and give a thumbs up or down (down means that combination is never suggested again).
- Forgotten items: clothes not worn in 2 months, oldest first, each with "Build around this". A banner on the
  wardrobe screen shows how many there are.
- Favourites: saved outfits, filtered by weather or style, each with times worn and last worn.
- Settings: back up the whole wardrobe to one file and restore it, add your own styles, fabrics and types, and choose
  light, dark or follow-phone.

## Develop

```sh
npm install
npm run dev      # local dev server
npm test         # unit tests (colour detection, outfits, weather, filters, tagging, backup, migrations)
npm run build    # type-check and build to dist/
npm run preview  # serve the built app
```

To try it on a phone during development, run `npm run dev -- --host` and open the shown network address on the phone
(same Wi-Fi). Installing to the home screen needs HTTPS, so use a deployed build for that.

## How it is built

- React, TypeScript and Vite; `vite-plugin-pwa` for offline support and installing.
- IndexedDB through Dexie. Items store a resized photo (about 1200 px) and a thumbnail (about 360 px) as Blobs.
- Hash routing, so the built `dist/` folder works on any static host.
- Colour detection (`src/lib/colours.ts`) finds the background by flood fill from the edges, uses a light background
  to correct white balance and exposure, groups the garment's pixels into a few colour clusters, merges shading and
  noise, and names each cluster in CIE LCh (family first, then shade). Soft colours (cream, beige, pastels) count as
  colours, not grey. Tests include samples of real photos. Gold, silver and Mix are never detected; pick them by hand.
- Outfits (`src/lib/outfit.ts`) come from rules, not AI: filter by weather, occasion, comfort and laundry; build
  a top and bottom or a dress, shoes, a layer when it is cold, and accessories; score about 500 combinations out of
  100 (colour 30, style 25, not worn lately 20, pattern 15, fabric 10); then pick randomly among the best few.
- Backups are JSON with base64 photos, plus saved outfits and votes. Restoring adds items and replaces items with the same id; it never deletes.

## License

[PolyForm Noncommercial License 1.0.0](LICENSE): free for personal and other noncommercial use. Commercial use needs permission from the author.
