import type { Viewport } from 'next'
import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { CLOTH_COOKIE, clothOf } from '@/lib/utils/clothColours'
import { redirect } from 'next/navigation'
import AlbumShell from './AlbumShell'

interface Props {
  params: Promise<{ albumId: string }>
  /** `page` is the open page, so that refreshing stays on it. Without it the cover shows. */
  searchParams: Promise<{ page?: string }>
}

/** The status bar starts in the cover's colour, rather than changing to it */
export async function generateViewport(): Promise<Viewport> {
  return { themeColor: clothOf((await cookies()).get(CLOTH_COOKIE)?.value).value }
}

export default async function AlbumPage({ params, searchParams }: Props) {
  const { albumId } = await params
  const { page: openPage } = await searchParams
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/sign-in')

  // Album + membership check
  const { data: album } = await supabase
    .from('albums')
    .select('id, title, cloth_colour, cover_photo, member_a, member_b, together_since')
    .eq('id', albumId)
    .single()

  // Accepting a partner request moves one person to the other's album, so an
  // old address leads home rather than to a 404
  if (!album || (album.member_a !== user.id && album.member_b !== user.id)) redirect('/')

  // Member profiles
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, display_name, avatar_url')
    .in('id', [album.member_a, album.member_b].filter(id => id !== null))

  const memberA = profiles?.find(p => p.id === album.member_a) ?? null
  const memberB = profiles?.find(p => p.id === album.member_b) ?? null

  // Partner requests only matter until someone has joined the album
  const { data: requests } = album.member_b
    ? { data: [] }
    : await supabase
        .from('partner_requests')
        .select(`
          id, from_user,
          sender:profiles!partner_requests_from_user_fkey ( username, display_name ),
          recipient:profiles!partner_requests_to_user_fkey ( username, display_name )
        `)
        .eq('status', 'pending')
        .order('created_at')

  const incoming = (requests ?? [])
    .filter(r => r.from_user !== user.id)
    .map(r => ({ id: r.id, person: r.sender }))
  const sent = requests?.find(r => r.from_user === user.id)
  const outgoing = sent ? { id: sent.id, person: sent.recipient } : null

  // Chapters → pages → memories (non-deleted)
  const { data: chaptersRaw, error: chaptersError } = await supabase
    .from('chapters')
    .select(`
      id, title, position,
      pages (
        id, position, layout, deleted_at, created_at,
        memories (
          id, page_id, slot, caption, story, memory_date, place,
          media_url, thumb_url, media_type, tilt, deleted_at, created_at
        )
      )
    `)
    .eq('album_id', albumId)
    .is('deleted_at', null)
    .order('position')
  if (chaptersError) throw new Error('The album could not be loaded') // rather than showing it empty

  // Sort pages and filter out memories that are deleted or still uploading
  const chapters = (chaptersRaw ?? []).map(c => ({
    ...c,
    pages: (c.pages ?? [])
      .filter((p: any) => !p.deleted_at)
      .sort((a: any, b: any) => a.position - b.position || a.created_at.localeCompare(b.created_at))
      .map((p: any) => ({
        ...p,
        memories: (p.memories ?? []).filter((m: any) => !m.deleted_at && m.media_url),
      })),
  }))

  // Row level security limits these to this album.
  // shortcut: the newest 1000 notes (the API's limit), load the rest per photo if an album gets there
  const { data: notesRaw } = await supabase
    .from('memory_notes')
    .select('id, memory_id, author_id, note, created_at')
    .order('created_at', { ascending: false })

  // Pre-generate signed URLs for thumb images (server-side, first load)
  const memoriesWithThumbs = chapters
    .flatMap(c => c.pages)
    .flatMap(p => p.memories)
    .filter((m: any) => m.thumb_url) as Array<{ id: string; thumb_url: string }>

  const signedUrlEntries = await Promise.all(
    memoriesWithThumbs.map(async m => {
      const { data } = await supabase.storage.from('thumbs').createSignedUrl(m.thumb_url, 3600)
      return [m.id, data?.signedUrl ?? ''] as [string, string]
    })
  )
  const initialSignedUrls = Object.fromEntries(signedUrlEntries.filter(([, url]) => url))

  // Cover photo signed URL
  let coverUrl: string | null = null
  if (album.cover_photo) {
    const { data } = await supabase.storage.from('originals').createSignedUrl(album.cover_photo, 3600)
    coverUrl = data?.signedUrl ?? null
  }

  return (
    <AlbumShell
      album={album}
      memberA={memberA}
      memberB={memberB}
      currentUserId={user.id}
      openPage={openPage}
      initialChapters={chapters as any}
      initialNotes={notesRaw ?? []}
      coverUrl={coverUrl}
      initialSignedUrls={initialSignedUrls}
      incomingRequests={incoming}
      outgoingRequest={outgoing}
    />
  )
}
