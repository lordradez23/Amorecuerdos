import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect(`/sign-up?invite=${token}`)
  }

  // Look up the invite
  const { data: request } = await supabase
    .from('partner_requests')
    .select('id, from_user, status, expires_at')
    .eq('invite_token', token)
    .single()

  if (!request || request.status !== 'pending' || new Date(request.expires_at) < new Date()) {
    return (
      <main className="min-h-screen bg-page flex items-center justify-center p-4">
        <div className="card text-center max-w-sm w-full">
          <p className="font-newsreader text-xl text-ink mb-2">This invite has expired or is no longer valid.</p>
          <a href="/add-partner" className="btn-ghost inline-block mt-2">Go back</a>
        </div>
      </main>
    )
  }

  if (request.from_user === user.id) {
    return (
      <main className="min-h-screen bg-page flex items-center justify-center p-4">
        <div className="card text-center max-w-sm w-full">
          <p className="font-newsreader text-xl text-ink">You can't accept your own invite.</p>
          <a href="/add-partner" className="btn-ghost inline-block mt-4">Go back</a>
        </div>
      </main>
    )
  }

  // Accept and create album
  await supabase.from('partner_requests').update({ status: 'accepted', to_user: user.id }).eq('id', request.id)
  const { data: album } = await supabase.from('albums').insert({
    title: 'Our Pages',
    cloth_colour: '#6B4A64',
    member_a: request.from_user,
    member_b: user.id,
  }).select('id').single()

  if (album) redirect(`/album/${album.id}`)
  redirect('/add-partner')
}
