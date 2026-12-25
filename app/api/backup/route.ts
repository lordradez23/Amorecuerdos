import { createServerClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import type { Database } from '@/lib/supabase/types'

export const runtime = 'nodejs'
export const maxDuration = 300

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const albumId = searchParams.get('albumId')
  if (!albumId) return NextResponse.json({ error: 'Missing albumId' }, { status: 400 })

  // Auth
  const cookieStore = await cookies()
  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
  )
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Membership check
  const { data: album } = await supabase
    .from('albums')
    .select('id, title, cover_photo, member_a, member_b, together_since')
    .eq('id', albumId)
    .single()
  if (!album || (album.member_a !== user.id && album.member_b !== user.id)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  // Fetch all memories with metadata
  const { data: chapters, error } = await supabase
    .from('chapters')
    .select(`id, title, position, pages(id, position, layout, deleted_at, memories(id, slot, caption, story, memory_date, place, media_url, media_type, deleted_at, created_at, memory_notes(note, updated_at, author:profiles(display_name))))`)
    .eq('album_id', albumId)
    .is('deleted_at', null)
    .order('position')
  // Better no backup than one that only looks complete
  if (error) return NextResponse.json({ error: 'Could not read the album' }, { status: 500 })

  // Not the ones still sealed for you: the database keeps those back
  const { data: letters, error: lettersError } = await supabase
    .from('letters')
    .select('id, body, photo, opens_at, created_at, author:profiles(display_name)')
    .order('opens_at')
  if (lettersError) return NextResponse.json({ error: 'Could not read the letters' }, { status: 500 })

  const files: { path: string; name: string; bucket?: string }[] = chapters
    .flatMap(c => c.pages)
    .flatMap(p => p.memories)
    .filter(m => m.media_url)
    .map(m => {
      const ext = m.media_url!.split('.').pop() ?? 'jpg'
      const safeName = (m.caption || m.id).replace(/[^a-z0-9]/gi, '_').slice(0, 40)
      return { path: m.media_url!, name: `originals/${safeName}_${m.id.slice(0, 8)}.${ext}` }
    })
  if (album.cover_photo) files.push({ path: album.cover_photo, name: 'cover.jpg' })
  letters.forEach(l => { if (l.photo) files.push({ path: l.photo, name: `letters/${l.id}.jpg`, bucket: 'letters' }) })

  // Build JSON manifest
  const manifest = {
    exported_at: new Date().toISOString(),
    album_id: albumId,
    album_title: album.title,
    together_since: album.together_since,
    chapters,
    letters,
  }

  // Dynamic import of JSZip (avoid bundling issues)
  const JSZip = (await import('jszip')).default
  const zip = new JSZip()

  zip.file('album.json', JSON.stringify(manifest, null, 2))

  // A few at a time, so a large album doesn't open hundreds of connections
  const missing: string[] = []
  const queue = [...files]
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let file = queue.shift(); file; file = queue.shift()) {
      const data = await download(supabase, file.path, file.bucket)
      if (data) zip.file(file.name, data)
      else missing.push(file.name)
    }
  }))
  if (missing.length > 0) {
    zip.file('MISSING FILES.txt', [
      'These could not be downloaded, so this backup is not complete.',
      'Please download it again later.', '', ...missing,
    ].join('\r\n'))
  }

  // Photos and videos are compressed already
  const zipBuffer = await zip.generateAsync({ type: 'uint8array', compression: 'STORE' })

  // Streamed because Vercel rejects ordinary responses over 4.5 MB
  const CHUNK = 256 * 1024
  let offset = 0
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (offset >= zipBuffer.length) { controller.close(); return }
      controller.enqueue(zipBuffer.slice(offset, offset + CHUNK))
      offset += CHUNK
    },
  })

  return new NextResponse(stream, {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="amorecuerdos-backup-${new Date().toISOString().slice(0, 10)}${missing.length > 0 ? '-INCOMPLETE' : ''}.zip"`,
    },
  })
}

/** Tries three times, because a missing photo is worse than a slow backup */
async function download(supabase: SupabaseClient<Database>, path: string, bucket = 'originals') {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const { data } = await supabase.storage.from(bucket).download(path).catch(() => ({ data: null }))
    if (data) return data.arrayBuffer()
    await new Promise(resolve => setTimeout(resolve, attempt * 300))
  }
  return null
}
