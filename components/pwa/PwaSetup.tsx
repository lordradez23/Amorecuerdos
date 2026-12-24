'use client'

import { useEffect } from 'react'
import InstallHelp from './InstallHelp'
import { listenForInstall } from './install'

/** Registers the service worker and catches Chrome's offer to install the app */
export default function PwaSetup() {
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    }
    return listenForInstall()
  }, [])
  return <InstallHelp />
}
