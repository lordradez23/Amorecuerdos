'use client'

import { useEffect, useState } from 'react'
import { pushState, turnOnPush, type PushState } from './push'

const LATER = 'notifications-later'

/** Offers notifications in the album itself, until they're on or declined */
export default function NotificationsPrompt({ partnerName, settingsOpen, onOpenSettings }: {
  partnerName: string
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
    <div role="region" aria-label="Notifications" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 py-2 bg-plum/10 border-b border-fold/60 flex-shrink-0">
      <p className="font-nunito text-sm text-ink">
        {state === 'blocked' ? 'Notifications are blocked on this phone.' : `Get a notification when ${partnerName} adds photos or leaves a note.`}
      </p>
      <div className="flex gap-2">
        <button onClick={later} className="h-10 px-3 rounded-lg font-nunito text-sm text-ink/70 hover:bg-plum/10">Not now</button>
        <button onClick={state === 'blocked' ? onOpenSettings : turnOn} disabled={busy} className="h-10 px-4 rounded-lg bg-plum text-white font-nunito text-sm font-semibold disabled:opacity-50">
          {busy ? 'One moment…' : state === 'blocked' ? 'How to allow' : 'Turn on'}
        </button>
      </div>
    </div>
  )
}
