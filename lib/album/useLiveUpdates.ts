import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

const TABLES = ['albums', 'chapters', 'pages', 'memories', 'memory_notes', 'partner_requests', 'profiles']

/** Reloads the album's data whenever either person changes something */
export function useLiveUpdates(albumId: string) {
  const router = useRouter()

  useEffect(() => {
    const supabase = createClient()
    let timer: ReturnType<typeof setTimeout>
    let joinedBefore = false

    // One upload makes several changes, so wait for them to settle
    function refresh() {
      clearTimeout(timer)
      timer = setTimeout(() => { if (navigator.onLine) router.refresh() }, 600)
    }
    // Phones cut the connection while the app is in the background
    function onVisible() {
      if (document.visibilityState === 'visible') refresh()
    }

    // Row level security decides which changes reach this person
    const channel = supabase.channel(`album-${albumId}`)
    TABLES.forEach(table =>
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, refresh)
    )
    channel.subscribe(status => {
      if (status !== 'SUBSCRIBED') return
      if (joinedBefore) refresh() // catch up after a dropped connection
      joinedBefore = true
    })
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', refresh)

    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', refresh)
      supabase.removeChannel(channel)
    }
  }, [albumId, router])
}
