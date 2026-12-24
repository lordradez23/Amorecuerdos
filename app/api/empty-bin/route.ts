import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { emptyExpired } from '@/lib/album/bin'

/** Deletes what has been in the bin for more than 30 days. Called when the album opens. */
export async function POST(req: NextRequest) {
  const { albumId } = await req.json().catch(() => ({}))
  if (typeof albumId !== 'string') return NextResponse.json({ error: 'Missing albumId' }, { status: 400 })

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    // Row level security limits this to the person's own album
    return NextResponse.json({ deleted: await emptyExpired(supabase, albumId) })
  } catch (err) {
    console.error('Emptying the bin failed', err)
    return NextResponse.json({ error: 'Could not empty the bin' }, { status: 500 })
  }
}
