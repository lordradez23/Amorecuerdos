import { createServerClient } from '@supabase/ssr'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import type { Database } from '@/lib/supabase/types'

export const runtime = 'nodejs'
export const maxDuration = 60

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
    .select('id, title, member_a, member_b')
    .eq('id', albumId)
    .single()
  if (!album || (album.member_a !== user.id && album.member_b !== user.id)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  // Fetch all memories with metadata
  const { data: chapters } = await supabase
    .from('chapters')
    .select(`id, title, position, pages(id, position, layout, memories(id, slot, caption, story, memory_date, place, media_url, media_type, created_at))`)
    .eq('album_id', albumId)
    .is('deleted_at', null)
    .order('position')

  const allMemories = (chapters ?? [])
    .flatMap((c: any) => c.pages ?? [])
    .flatMap((p: any) => p.memories ?? [])
    .filter((m: any) => m.media_url)

  // Build JSON manifest
  const manifest = {
    exported_at: new Date().toISOString(),
    album_id: albumId,
    album_title: album.title,
    chapters: chapters ?? [],
  }

  // Dynamic import of JSZip (avoid bundling issues)
  const JSZip = (await import('jszip')).default
  const zip = new JSZip()

  zip.file('album.json', JSON.stringify(manifest, null, 2))

  // Download each original and add to zip
  await Promise.all(
    allMemories.map(async (m: any) => {
      try {
        const { data } = await supabase.storage.from('originals').download(m.media_url)
        if (!data) return
        const ext = m.media_url.split('.').pop() ?? 'jpg'
        const safeName = (m.caption ?? m.id).replace(/[^a-z0-9]/gi, '_').slice(0, 40)
        zip.file(`originals/${safeName}_${m.id.slice(0, 8)}.${ext}`, data)
      } catch {}
    })
  )

  const zipBuffer = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })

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
      'Content-Disposition': `attachment; filename="amorecuerdos-backup-${new Date().toISOString().slice(0, 10)}.zip"`,
    },
  })
}
