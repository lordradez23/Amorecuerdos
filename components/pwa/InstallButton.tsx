'use client'

import { useInstall } from './install'

export default function InstallButton({ className }: { className: string }) {
  const install = useInstall()
  if (!install) return null
  return <button type="button" onClick={install} className={className}>Install app</button>
}
