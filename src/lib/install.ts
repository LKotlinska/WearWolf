import { createStore, useStore } from './stores'

/** Chrome's install event; not in TypeScript's DOM types yet. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type InstallState =
  /** Opened from the home screen, or just installed. */
  | 'installed'
  /** The browser can show its install dialog. */
  | 'ready'
  /** iPhone and iPad: no install dialog, only Share > Add to Home Screen. */
  | 'ios'
  /** The browser hasn't offered an install (yet), or doesn't support it. */
  | 'unavailable'

const standalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
const ios = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

let deferred: InstallPromptEvent | null = null
const store = createStore<InstallState>(standalone() ? 'installed' : ios() ? 'ios' : 'unavailable')

// Listen from startup: Chrome fires the event once, often before Settings is opened.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  deferred = e as InstallPromptEvent
  store.set('ready')
})
window.addEventListener('appinstalled', () => {
  deferred = null
  store.set('installed')
})

export const useInstallState = () => useStore(store)[0]

/** Shows the browser's install dialog. Must be called from a tap. */
export async function promptInstall() {
  if (!deferred) return
  const e = deferred
  await e.prompt()
  const { outcome } = await e.userChoice
  // Chrome allows one prompt per event; it fires a new one later if still installable.
  deferred = null
  store.set(outcome === 'accepted' ? 'installed' : 'unavailable')
}
