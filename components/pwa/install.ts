import { useSyncExternalStore } from 'react'

/** Chrome's install event, which TypeScript doesn't know about */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>
}

let offer: InstallPromptEvent | null = null
let helpOpen = false
const listeners = new Set<() => void>()

function notify() {
  listeners.forEach(listener => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

function setOffer(next: InstallPromptEvent | null) {
  offer = next
  notify()
}

export function setInstallHelp(open: boolean) {
  helpOpen = open
  notify()
}

export function listenForInstall() {
  function onOffer(e: Event) {
    e.preventDefault() // we show our own button instead
    setOffer(e as InstallPromptEvent)
  }
  function onInstalled() { setOffer(null) }
  window.addEventListener('beforeinstallprompt', onOffer)
  window.addEventListener('appinstalled', onInstalled)
  return () => {
    window.removeEventListener('beforeinstallprompt', onOffer)
    window.removeEventListener('appinstalled', onInstalled)
  }
}

/** Whether to show the steps for installing by hand */
export function useInstallHelp() {
  return useSyncExternalStore(subscribe, () => helpOpen, () => false)
}

/**
 * Installs the app, or null when this already is the installed app. Browsers
 * don't always offer to install, and don't say why, so then it shows how.
 */
export function useInstall(): (() => void) | null {
  const installed = useSyncExternalStore(
    subscribe,
    () => window.matchMedia('(display-mode: standalone)').matches,
    () => true
  )
  if (installed) return null
  return () => {
    if (!offer) return setInstallHelp(true)
    offer.prompt()
    setOffer(null) // each offer works only once
  }
}
