import { createServerClient } from '@supabase/ssr'
import { createClient as createServiceClient } from '@supabase/supabase-js'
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
  const kind = formData.get('kind') as 'original' | 'thumb' | 'cover' | null

  // A cover belongs to the album itself, not to a memory
  if (!file || !albumId || !kind || (kind !== 'cover' && !memoryId)) {
    return NextResponse.json({ error: 'Missing fields' }, { status: 400 })
  }
  if (!['original', 'thumb', 'cover'].includes(kind) || (memoryId && !UUID.test(memoryId))) {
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

  // Use service role for storage writes
  const service = createServiceClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const bucket = kind === 'thumb' ? 'thumbs' : 'originals'
  const path = kind === 'cover'
    ? `${albumId}/cover/original.jpg`
    : `${albumId}/${memoryId}/${kind}.jpg`

  const uploadBuffer = await sharp(Buffer.from(await file.arrayBuffer()))
    .rotate()           // auto-rotate from EXIF orientation
    // sharp drops all metadata (GPS, camera) by default. Don't add
    // .withMetadata() here: it keeps the original EXIF.
    .jpeg({ quality: kind === 'thumb' ? 75 : 88, mozjpeg: true })
    .toBuffer()

  const { error: uploadError } = await service.storage
    .from(bucket)
    .upload(path, uploadBuffer, { contentType: 'image/jpeg', upsert: true })

  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 500 })
  }

  return NextResponse.json({ path, bucket })
}
