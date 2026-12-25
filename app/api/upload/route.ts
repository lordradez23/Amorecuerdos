import { createServerClient } from '@supabase/ssr'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import sharp from 'sharp'
import type { Database } from '@/lib/supabase/types'

export const runtime = 'nodejs'
export const maxDuration = 30

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

export async function POST(req: NextRequest) {
  // Auth check
  const cookieStore = await cookies()
  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: () => {},
      },
    }
  )
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const formData = await req.formData()
  const file = formData.get('file') as File | null
  const albumId = formData.get('albumId') as string | null
  const memoryId = formData.get('memoryId') as string | null
  const kind = formData.get('kind') as 'original' | 'thumb' | 'cover' | 'letter' | null

  // Covers and letters don't belong to a memory
  const alone = kind === 'cover' || kind === 'letter'
  if (!file || !albumId || !kind || (!alone && !memoryId)) {
    return NextResponse.json({ error: 'Missing fields' }, { status: 400 })
  }
  if (!['original', 'thumb', 'cover', 'letter'].includes(kind) || (memoryId && !UUID.test(memoryId))) {
    return NextResponse.json({ error: 'Invalid fields' }, { status: 400 })
  }
  // Videos go straight from the browser to storage
  if (!file.type.startsWith('image/')) {
    return NextResponse.json({ error: 'Only images can be uploaded here' }, { status: 415 })
  }

  // Verify album membership
  const { data: album } = await supabase
    .from('albums')
    .select('id')
    .eq('id', albumId)
    .or(`member_a.eq.${user.id},member_b.eq.${user.id}`)
    .single()

  if (!album) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const bucket = kind === 'thumb' ? 'thumbs' : kind === 'letter' ? 'letters' : 'originals'
  const path = kind === 'cover'
    ? `${albumId}/cover/${crypto.randomUUID()}.jpg`
    : kind === 'letter'
      ? `${user.id}/${crypto.randomUUID()}.jpg` // not under the album, or your partner could open it early
      : `${albumId}/${memoryId}/${kind}.jpg`

  const uploadBuffer = await sharp(Buffer.from(await file.arrayBuffer()))
    .rotate()           // auto-rotate from EXIF orientation
    // sharp drops all metadata (GPS, camera) by default. Don't add
    // .withMetadata() here: it keeps the original EXIF.
    .jpeg({ quality: kind === 'thumb' ? 75 : 88, mozjpeg: true })
    .toBuffer()

  // Runs as the signed-in user, so the storage policies apply. They allow
  // adding files but not overwriting them: every path must be new.
  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(path, uploadBuffer, { contentType: 'image/jpeg' })

  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 500 })
  }

  return NextResponse.json({ path, bucket })
}
