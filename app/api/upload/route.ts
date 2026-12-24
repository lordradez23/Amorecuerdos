import { createServerClient } from '@supabase/ssr'
import { createClient as createServiceClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import sharp from 'sharp'
import type { Database } from '@/lib/supabase/types'

export const runtime = 'nodejs'
export const maxDuration = 30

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
  const kind = formData.get('kind') as 'original' | 'thumb' | null

  if (!file || !albumId || !memoryId || !kind) {
    return NextResponse.json({ error: 'Missing fields' }, { status: 400 })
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

  const isVideo = file.type.startsWith('video/')
  const bucket = kind === 'original' ? 'originals' : 'thumbs'
  const ext = isVideo ? getVideoExt(file.type) : 'jpg'
  const path = `${albumId}/${memoryId}/${kind}.${ext}`

  let uploadBuffer: Buffer
  let contentType: string

  if (isVideo) {
    // Videos: pass through as-is (no server compression)
    const arrayBuffer = await file.arrayBuffer()
    uploadBuffer = Buffer.from(arrayBuffer)
    contentType = file.type
  } else {
    // Images: strip EXIF via sharp, re-encode as JPEG
    const arrayBuffer = await file.arrayBuffer()
    const inputBuffer = Buffer.from(arrayBuffer)

    uploadBuffer = await sharp(inputBuffer)
      .rotate()           // auto-rotate from EXIF orientation
      // sharp drops all metadata (GPS, camera) by default. Don't add
      // .withMetadata() here: it keeps the original EXIF.
      .jpeg({ quality: kind === 'thumb' ? 75 : 88, mozjpeg: true })
      .toBuffer()

    contentType = 'image/jpeg'
  }

  const { error: uploadError } = await service.storage
    .from(bucket)
    .upload(path, uploadBuffer, { contentType, upsert: true })

  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 500 })
  }

  return NextResponse.json({ path, bucket })
}

function getVideoExt(mimeType: string): string {
  if (mimeType === 'video/quicktime') return 'mov'
  if (mimeType === 'video/webm') return 'webm'
  return 'mp4'
}
