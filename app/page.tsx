import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

export default async function RootPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/sign-in')

  // Check if user already has an album
  const { data: album } = await supabase
    .from('albums')
    .select('id')
    .or(`member_a.eq.${user.id},member_b.eq.${user.id}`)
    .single()

  if (album) redirect(`/album/${album.id}`)

  redirect('/add-partner')
}
