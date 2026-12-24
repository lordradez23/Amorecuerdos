import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/types'

type Db = SupabaseClient<Database>

export const BIN_DAYS = 30
const DAY = 24 * 60 * 60 * 1000
const TABLES = { photo: 'memories', page: 'pages', chapter: 'chapters' } as const

interface Files { originals: string[]; thumbs: string[] }

export interface BinItem {
  kind: keyof typeof TABLES
  id: string
  label: string | null
  deletedAt: string
  thumb: string | null
  photoCount: number
  files: Files
}

/**
 * Everything in the bin, newest first. Things inside a deleted page or chapter
 * aren't listed separately: they come back, or go, with it.
 */
export async function loadBin(supabase: Db, albumId: string): Promise<BinItem[]> {
  const { data, error } = await supabase
    .from('chapters')
    .select(`
      id, title, deleted_at,
      pages ( id, position, deleted_at,
        memories ( id, caption, media_url, thumb_url, deleted_at ) )
    `)
    .eq('album_id', albumId)
  if (error) throw error

  const items: BinItem[] = []
  for (const chapter of data) {
    if (chapter.deleted_at) {
      items.push(toItem('chapter', chapter.id, chapter.title, chapter.deleted_at, chapter.pages.flatMap(p => p.memories)))
      continue
    }
    for (const page of chapter.pages) {
      if (page.deleted_at) {
        items.push(toItem('page', page.id, `Page from ${chapter.title}`, page.deleted_at, page.memories))
        continue
      }
      for (const memory of page.memories) {
        if (memory.deleted_at) items.push(toItem('photo', memory.id, memory.caption, memory.deleted_at, [memory]))
      }
    }
  }
  return items.sort((a, b) => Date.parse(b.deletedAt) - Date.parse(a.deletedAt))
}

function toItem(
  kind: BinItem['kind'], id: string, label: string | null, deletedAt: string,
  memories: { media_url: string | null; thumb_url: string | null }[],
): BinItem {
  const present = (paths: (string | null)[]) => paths.filter(p => p !== null)
  const thumbs = present(memories.map(m => m.thumb_url))
  return {
    kind, id, label, deletedAt,
    thumb: thumbs[0] ?? null,
    photoCount: memories.filter(m => m.media_url).length,
    files: { originals: present(memories.map(m => m.media_url)), thumbs },
  }
}

export function daysLeft(item: BinItem, now = Date.now()) {
  return Math.max(0, Math.ceil(BIN_DAYS - (now - Date.parse(item.deletedAt)) / DAY))
}

export async function restoreItem(supabase: Db, item: BinItem) {
  const { error } = item.kind === 'photo'
    ? await supabase.rpc('restore_memory', { memory_id: item.id })
    : await supabase.from(TABLES[item.kind]).update({ deleted_at: null }).eq('id', item.id)
  if (error) throw error
}

/** Deletes an item, everything inside it, and the files in storage. Can't be undone. */
export async function deleteForever(supabase: Db, item: BinItem) {
  // Files first: access to some of them depends on the memory still existing,
  // and if this fails the item stays in the bin to try again
  await deleteFiles(supabase, item.files)
  const { error } = await supabase
    .from(TABLES[item.kind]).delete().eq('id', item.id).not('deleted_at', 'is', null)
  if (error) throw error
}

export async function deleteFiles(supabase: Db, files: Files) {
  for (const bucket of ['originals', 'thumbs'] as const) {
    for (let i = 0; i < files[bucket].length; i += 100) {
      const { error } = await supabase.storage.from(bucket).remove(files[bucket].slice(i, i + 100))
      if (error) throw error
    }
  }
}

/** Run on the server, whose clock can be trusted */
export async function emptyExpired(supabase: Db, albumId: string) {
  const items = await loadBin(supabase, albumId)
  const expired = items.filter(i => Date.now() - Date.parse(i.deletedAt) > BIN_DAYS * DAY)
  for (const item of expired) await deleteForever(supabase, item)
  return expired.length
}
