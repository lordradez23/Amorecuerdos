import { useSyncExternalStore } from 'react'

/** Chrome's install event, which TypeScript doesn't know about */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>
}

let offer: InstallPromptEvent | null = null
const listeners = new Set<() => void>()

function setOffer(next: InstallPromptEvent | null) {
  offer = next
  listeners.forEach(notify => notify())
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

/** Opens the install prompt, or null when the app can't be installed or already is */
export function useInstall(): (() => void) | null {
  const current = useSyncExternalStore(
    notify => { listeners.add(notify); return () => listeners.delete(notify) },
    () => offer,
    () => null
  )
  if (!current) return null
  return () => {
    current.prompt()
    setOffer(null) // each offer works only once
  }
}
