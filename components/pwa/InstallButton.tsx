'use client'

import Icon from '@/components/ui/Icon'
import { useInstall } from './install'

export default function InstallButton({ className, icon }: { className: string; icon?: string }) {
  const install = useInstall()
  if (!install) return null
  return <button type="button" onClick={install} className={className}>{icon && <Icon d={icon} />}Install app</button>
}
