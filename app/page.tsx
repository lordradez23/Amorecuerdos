import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

export default async function RootPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/sign-in')

  // Every account gets an album at sign-up
  const { data: album } = await supabase
    .from('albums')
    .select('id')
    .or(`member_a.eq.${user.id},member_b.eq.${user.id}`)
    .single()

  if (!album) throw new Error('No album found for this account')

  redirect(`/album/${album.id}`)
}
