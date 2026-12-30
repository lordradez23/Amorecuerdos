'use client'

import { useEffect, useState } from 'react'
import Icon, { BELL_ICON } from '@/components/ui/Icon'
import { pushState, turnOnPush, type PushState } from './push'

const LATER = 'notifications-later'

/** Offers notifications in the album itself, until they're on or declined */
export default function NotificationsPrompt({ settingsOpen, onOpenSettings }: {
  settingsOpen: boolean
  onOpenSettings: () => void
}) {
  const [state, setState] = useState<PushState | null>(null)
  const [busy, setBusy] = useState(false)

  // Again after the settings close, because they may have changed there
  useEffect(() => {
    if (!settingsOpen && !localStorage.getItem(LATER)) pushState().then(setState)
  }, [settingsOpen])

  async function turnOn() {
    setBusy(true)
    const result = await turnOnPush().catch(() => null)
    setBusy(false)
    if (result) setState(result)
    if (result !== 'on') onOpenSettings() // says what is wrong, and what to do
  }

  function later() {
    localStorage.setItem(LATER, '1')
    setState(null)
  }

  if (state !== 'off' && state !== 'blocked') return null
  return (
    <div role="region" aria-label="Notifications" className="flex items-center gap-3 pl-4 sm:pl-6 pr-2 py-1.5 bg-plum/10 border-b border-fold/60 flex-shrink-0">
      <Icon d={BELL_ICON} className="w-5 h-5 text-plum" />
      <p className="flex-1 min-w-0 font-nunito text-sm text-ink">
        {state === 'blocked' ? 'Notifications are blocked on this phone.' : 'Hear about new photos, notes and letters.'}
      </p>
      <button onClick={state === 'blocked' ? onOpenSettings : turnOn} disabled={busy} className="h-11 px-4 flex-shrink-0 rounded-lg bg-plum text-white font-nunito text-sm font-semibold disabled:opacity-50">
        {busy ? 'One moment…' : state === 'blocked' ? 'How to allow' : 'Turn on'}
      </button>
      <button onClick={later} aria-label="Not now" title="Not now" className="w-11 h-11 flex-shrink-0 flex items-center justify-center rounded-lg text-ink/70 hover:bg-plum/10">
        <Icon d="M6 18L18 6M6 6l12 12" />
      </button>
    </div>
  )
}
