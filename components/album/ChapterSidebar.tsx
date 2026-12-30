'use client'

import Icon, { BIN_ICON } from '@/components/ui/Icon'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { SLOT_COUNTS } from '@/lib/album/layouts'
import type { Chapter } from '@/lib/album/types'

interface Props {
  albumId: string
  chapters: Chapter[]
  currentPageId: string | null
  onNavigate: (pageId: string) => void
  onChaptersChanged: (chapters: Chapter[]) => void
  onPageAdded: (chapters: Chapter[], pageId: string) => void
}

const LAYOUTS = ['single', 'two', 'three', 'four'] as const
const LAYOUT_LABELS: Record<string, string> = { single: '1 photo', two: '2 photos', three: '3 photos', four: '4 photos' }

export default function ChapterSidebar({ albumId, chapters, currentPageId, onNavigate, onChaptersChanged, onPageAdded }: Props) {
  const supabase = createClient()
  const pageIds = chapters.flatMap(c => c.pages.map(p => p.id)) // numbered through the whole album, like the pages themselves
  const [newChapterTitle, setNewChapterTitle] = useState('')
  const [addingChapter, setAddingChapter] = useState(false)
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [error, setError] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  async function addChapter() {
    if (!newChapterTitle.trim()) return
    const position = Math.max(0, ...chapters.map(c => c.position)) + 1
    setError('')
    const { data, error } = await supabase
      .from('chapters')
      .insert({ album_id: albumId, title: newChapterTitle.trim(), position })
      .select('id, title, position').single()
    if (error) { setError('Could not add the chapter. Please try again.'); return }
    onChaptersChanged([...chapters, { ...data, pages: [] }])
    setNewChapterTitle('')
    setAddingChapter(false)
  }

  async function renameChapter(id: string) {
    const title = editTitle.trim()
    if (!title) return
    setError('')
    const { error } = await supabase.from('chapters').update({ title }).eq('id', id)
    if (error) { setError('Could not rename the chapter. Please try again.'); return }
    onChaptersChanged(chapters.map(c => c.id === id ? { ...c, title } : c))
    setEditingChapterId(null)
  }

  async function deleteChapter(id: string) {
    setError('')
    const { error } = await supabase.from('chapters').update({ deleted_at: new Date().toISOString() }).eq('id', id)
    if (error) { setError('Could not delete the chapter. Please try again.'); return }
    onChaptersChanged(chapters.filter(c => c.id !== id))
  }

  async function addPage(chapterId: string, layout: typeof LAYOUTS[number]) {
    const chapter = chapters.find(c => c.id === chapterId)
    if (!chapter) return
    const position = Math.max(0, ...chapter.pages.map(p => p.position)) + 1
    setError('')
    const { data, error } = await supabase
      .from('pages')
      .insert({ chapter_id: chapterId, position, layout })
      .select('id, position, layout').single()
    if (error) { setError('Could not add the page. Please try again.'); return }
    onPageAdded(chapters.map(c =>
      c.id === chapterId ? { ...c, pages: [...c.pages, { ...data, memories: [] }] } : c
    ), data.id)
  }

  async function deletePage(chapterId: string, pageId: string) {
    setError('')
    const { error } = await supabase.from('pages').update({ deleted_at: new Date().toISOString() }).eq('id', pageId)
    if (error) { setError('Could not delete the page. Please try again.'); return }
    onChaptersChanged(chapters.map(c =>
      c.id === chapterId ? { ...c, pages: c.pages.filter(p => p.id !== pageId) } : c
    ))
  }

  return (
    <nav className="flex flex-col gap-6" aria-label="Album chapters">
      {error && <p role="alert" className="font-nunito text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
      {chapters.map(chapter => (
        <div key={chapter.id} className="flex flex-col gap-1">
          {/* Chapter header */}
          <div className="flex items-center gap-1 group">
            {editingChapterId === chapter.id ? (
              <form
                className="flex gap-1 flex-1"
                onSubmit={e => { e.preventDefault(); renameChapter(chapter.id) }}
              >
                <input
                  autoFocus
                  aria-label="Chapter name"
                  value={editTitle}
                  onChange={e => setEditTitle(e.target.value)}
                  className="input-field !px-3 h-11 min-w-0 flex-1"
                />
                <button type="submit" className="btn-primary text-sm !px-3 h-11">Save</button>
                <button type="button" onClick={() => setEditingChapterId(null)} aria-label="Cancel" className="btn-ghost !px-3 h-11"><Icon d="M6 18L18 6M6 6l12 12" className="w-4 h-4" /></button>
              </form>
            ) : (
              <>
                <span className="font-newsreader text-lg text-ink flex-1 truncate">{chapter.title}</span>
                <button
                  onClick={() => { setEditingChapterId(chapter.id); setEditTitle(chapter.title) }}
                  className="w-11 h-11 lg:w-9 lg:h-9 flex items-center justify-center rounded-lg lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100 text-ink/50 hover:text-plum transition-opacity"
                  aria-label={`Rename ${chapter.title}`}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                  </svg>
                </button>
                <button
                  onClick={() => setConfirmDeleteId(chapter.id)}
                  className="w-11 h-11 lg:w-9 lg:h-9 flex items-center justify-center rounded-lg lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100 text-ink/50 hover:text-red-400 transition-opacity"
                  aria-label={`Delete ${chapter.title}`}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </>
            )}
          </div>

          {confirmDeleteId === chapter.id && (
            <ConfirmDelete what="chapter and its pages" onCancel={() => setConfirmDeleteId(null)} onDelete={() => deleteChapter(chapter.id)} />
          )}

          {/* Pages */}
          <div className="flex flex-col gap-1">
            {chapter.pages.map(page => (
              <div key={page.id} className="flex flex-col gap-2">
              <div className="flex items-center gap-1">
              <button
                onClick={() => onNavigate(page.id)}
                className={`flex-1 min-w-0 flex items-center justify-between text-left px-3 h-11 rounded-lg text-sm font-nunito transition-colors ${
                  currentPageId === page.id
                    ? 'bg-plum/10 text-plum font-semibold'
                    : 'text-ink/70 hover:bg-fold/40 hover:text-ink'
                }`}
              >
                <span>Page {pageIds.indexOf(page.id) + 1}</span>
                <span className="text-ink/70 text-xs font-normal">{page.memories.filter(m => !m.deleted_at).length} of {SLOT_COUNTS[page.layout]} filled</span>
              </button>
              {currentPageId === page.id && (
                <button
                  onClick={() => setConfirmDeleteId(page.id)}
                  className="w-11 h-11 flex-shrink-0 flex items-center justify-center rounded-lg text-ink/60 hover:text-red-700"
                  aria-label={`Delete page ${pageIds.indexOf(page.id) + 1}`}
                >
                  <Icon d={BIN_ICON} className="w-4 h-4" />
                </button>
              )}
              </div>
              {confirmDeleteId === page.id && (
                <ConfirmDelete what="page and its photos" onCancel={() => setConfirmDeleteId(null)} onDelete={() => deletePage(chapter.id, page.id)} />
              )}
              </div>
            ))}

            {/* Add page */}
            <AddPageButton onAdd={layout => addPage(chapter.id, layout)} />
          </div>
        </div>
      ))}

      {/* Add chapter */}
      {addingChapter ? (
        <form
          className="flex gap-1"
          onSubmit={e => { e.preventDefault(); addChapter() }}
        >
          <input
            autoFocus
            aria-label="Chapter name"
            value={newChapterTitle}
            onChange={e => setNewChapterTitle(e.target.value)}
            placeholder="Chapter name"
            className="input-field !px-3 h-11 min-w-0 flex-1"
          />
          <button type="submit" className="btn-primary text-sm !px-3 h-11">Add</button>
          <button type="button" onClick={() => setAddingChapter(false)} aria-label="Cancel" className="btn-ghost !px-3 h-11"><Icon d="M6 18L18 6M6 6l12 12" className="w-4 h-4" /></button>
        </form>
      ) : (
        <button
          onClick={() => setAddingChapter(true)}
          className="flex items-center justify-center gap-2 h-11 rounded-lg border border-plum/30 font-nunito text-sm font-semibold text-plum hover:bg-plum/5 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
          Add chapter
        </button>
      )}
    </nav>
  )
}

function ConfirmDelete({ what, onCancel, onDelete }: { what: string; onCancel: () => void; onDelete: () => void }) {
  return (
    <div className="flex flex-col gap-2 p-3 rounded-lg bg-red-50">
      <p className="font-nunito text-sm text-ink">Delete this {what}? You can restore it from the bin for 30 days.</p>
      <div className="flex gap-2">
        <button onClick={onCancel} className="flex-1 h-11 rounded-lg font-nunito text-sm text-ink hover:bg-white">Cancel</button>
        <button onClick={onDelete} className="flex-1 h-11 rounded-lg font-nunito text-sm font-semibold text-red-700 hover:bg-white">Delete</button>
      </div>
    </div>
  )
}

function AddPageButton({ onAdd }: { onAdd: (layout: typeof LAYOUTS[number]) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <button
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        className="flex items-center gap-2 h-11 px-3 font-nunito text-sm text-ink/70 hover:text-plum transition-colors"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.5v15m7.5-7.5h-15" />
        </svg>
        Add page
      </button>
      {open && (
        <div className="grid grid-cols-2 gap-2 px-3 pb-2">
          {LAYOUTS.map(l => (
            <button
              key={l}
              onClick={() => { onAdd(l); setOpen(false) }}
              className="h-10 rounded-lg border border-fold font-nunito text-sm text-ink hover:border-plum/50 hover:bg-blush/20 transition-colors"
            >
              {LAYOUT_LABELS[l]}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
