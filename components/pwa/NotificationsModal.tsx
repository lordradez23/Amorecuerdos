'use client'

import { useEffect, useState } from 'react'
import Modal from '@/components/ui/Modal'
import { pushState, turnOffPush, turnOnPush, type PushState } from './push'

export default function NotificationsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [state, setState] = useState<PushState | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setError('')
    pushState().then(setState)
  }, [open])

  async function toggle() {
    setBusy(true)
    setError('')
    try {
      if (state === 'on') await turnOffPush()
      else await turnOnPush()
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'That didn’t work. Please try again.')
    }
    setState(await pushState())
    setBusy(false)
  }

  return (
    <Modal open={open} onClose={onClose} title="Notifications" size="sm">
      <div className="flex flex-col gap-4 font-nunito text-sm text-ink/80">
        <p>Hear about it on this phone or computer when:</p>
        <ul className="list-disc pl-5 flex flex-col gap-1">
          <li>your other half adds photos or videos</li>
          <li>your other half leaves a note on a photo</li>
          <li>your other half writes you a letter, and when it opens</li>
          <li>you have memories from this day in past years, at 8 in the morning</li>
        </ul>

        {error && <p role="alert" className="text-red-600">{error}</p>}
        {state === 'unsupported' && <p role="status">This browser can’t show notifications. On Android, use Chrome.</p>}
        {state === 'blocked' && (
          <p role="status">
            Notifications are blocked for this app. Allow them in your phone’s settings for Amorecuerdos, or in Chrome’s site settings, then come back here.
          </p>
        )}
        {(state === 'on' || state === 'off') && (
          <button onClick={toggle} disabled={busy} className={state === 'on' ? 'btn-ghost' : 'btn-primary'}>
            {busy ? 'One moment…' : state === 'on' ? 'Turn off notifications' : 'Turn on notifications'}
          </button>
        )}
      </div>
    </Modal>
  )
}
