'use client'

import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import Icon from '@/components/ui/Icon'
import { turnOffPush } from '@/components/pwa/push'

export default function SignOutButton({ className, icon }: { className: string; icon?: string }) {
  const router = useRouter()

  async function handleSignOut() {
    const supabase = createClient()
    await turnOffPush().catch(() => {}) // this phone may be someone else's next
    await supabase.auth.signOut()
    router.push('/sign-in')
    router.refresh()
  }

  return (
    <button onClick={handleSignOut} className={className}>
      {icon && <Icon d={icon} />}Sign out
    </button>
  )
}
