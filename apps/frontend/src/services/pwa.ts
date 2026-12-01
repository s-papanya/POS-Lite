// Service worker registration and the "install app" prompt.
// The browser fires `beforeinstallprompt` once, early, so it is captured at startup and kept here
// until the user taps the install button in Settings.

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferredPrompt: BeforeInstallPromptEvent | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())

export function setupPwa() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault() // show our own button instead of the browser's mini bar
    deferredPrompt = event as BeforeInstallPromptEvent
    notify()
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    notify()
  })

  // Only in production builds: in development a cached app would hide code changes.
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // The app works without it; it just won't be installable or open offline.
      })
    })
  }
}

export function subscribeInstall(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const canPromptInstall = () => deferredPrompt !== null

export async function promptInstall(): Promise<boolean> {
  if (!deferredPrompt) return false
  const event = deferredPrompt
  deferredPrompt = null
  notify()
  await event.prompt()
  return (await event.userChoice).outcome === 'accepted'
}

/** Already opened as an installed app (home screen icon). */
export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

/** iPhone/iPad Safari has no install prompt; the user adds it from the Share menu. */
export const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
