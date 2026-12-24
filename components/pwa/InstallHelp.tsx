'use client'

import Modal from '@/components/ui/Modal'
import { setInstallHelp, useInstallHelp } from './install'

const close = () => setInstallHelp(false)

/** Shown when the browser hasn't offered to install the app by itself */
export default function InstallHelp() {
  const open = useInstallHelp()
  return (
    <Modal open={open} onClose={close} title="Install app" size="sm">
      <div className="flex flex-col gap-4 font-nunito text-sm text-ink/80">
        <p><strong>Already installed?</strong> Look for Amorecuerdos on your home screen or in your list of apps.</p>
        <div>
          <p className="font-bold mb-1">On Android</p>
          <ol className="list-decimal pl-5 flex flex-col gap-1">
            <li>Open this page in Chrome. If you tapped a link in another app, use that app’s menu to open it in Chrome.</li>
            <li>Tap Chrome’s ⋮ menu, at the top right.</li>
            <li>Tap <strong>Add to Home screen</strong> or <strong>Install app</strong>, then <strong>Install</strong>.</li>
          </ol>
        </div>
        <div>
          <p className="font-bold mb-1">On iPhone</p>
          <p>In Safari, tap the Share button, then <strong>Add to Home Screen</strong>.</p>
        </div>
      </div>
    </Modal>
  )
}
