'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

interface PageRow { id: string; position: number; layout: 'single' | 'two' | 'three' | 'four' }
interface Chapter { id: string; title: string; position: number; pages: PageRow[] }

interface Props {
  albumId: string
  chapters: Chapter[]
  currentPageId: string | null
  onNavigate: (pageId: string) => void
  onChaptersChanged: (chapters: Chapter[]) => void
}

const LAYOUTS = ['single', 'two', 'three', 'four'] as const
const LAYOUT_LABELS: Record<string, string> = { single: '1 photo', two: '2 photos', three: '3 photos', four: '4 photos' }

export default function ChapterSidebar({ albumId, chapters, currentPageId, onNavigate, onChaptersChanged }: Props) {
  const supabase = createClient()
  const [newChapterTitle, setNewChapterTitle] = useState('')
  const [addingChapter, setAddingChapter] = useState(false)
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')

  async function addChapter() {
    if (!newChapterTitle.trim()) return
    const position = chapters.length + 1
    const { data } = await supabase
      .from('chapters')
      .insert({ album_id: albumId, title: newChapterTitle.trim(), position })
      .select('id, title, position').single()
    if (data) {
      onChaptersChanged([...chapters, { ...data, pages: [] }])
      setNewChapterTitle('')
      setAddingChapter(false)
    }
  }

  async function renameChapter(id: string) {
    await supabase.from('chapters').update({ title: editTitle }).eq('id', id)
    onChaptersChanged(chapters.map(c => c.id === id ? { ...c, title: editTitle } : c))
    setEditingChapterId(null)
  }

  async function deleteChapter(id: string) {
    await supabase.from('chapters').update({ deleted_at: new Date().toISOString() }).eq('id', id)
    onChaptersChanged(chapters.filter(c => c.id !== id))
  }

  async function addPage(chapterId: string, layout: typeof LAYOUTS[number]) {
    const chapter = chapters.find(c => c.id === chapterId)
    if (!chapter) return
    const position = chapter.pages.length + 1
    const { data } = await supabase
      .from('pages')
      .insert({ chapter_id: chapterId, position, layout })
      .select('id, position, layout').single()
    if (data) {
      onChaptersChanged(chapters.map(c =>
        c.id === chapterId ? { ...c, pages: [...c.pages, data] } : c
      ))
      onNavigate(data.id)
    }
  }

  async function deletePage(chapterId: string, pageId: string) {
    await supabase.from('pages').update({ deleted_at: new Date().toISOString() }).eq('id', pageId)
    onChaptersChanged(chapters.map(c =>
      c.id === chapterId ? { ...c, pages: c.pages.filter(p => p.id !== pageId) } : c
    ))
  }

  return (
    <nav className="flex flex-col gap-2 h-full overflow-y-auto" aria-label="Album chapters">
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
                  value={editTitle}
                  onChange={e => setEditTitle(e.target.value)}
                  className="input-field text-sm py-1 flex-1"
                />
                <button type="submit" className="btn-primary text-xs px-2 py-1">Save</button>
                <button type="button" onClick={() => setEditingChapterId(null)} className="btn-ghost text-xs px-2 py-1">✕</button>
              </form>
            ) : (
              <>
                <span className="font-newsreader text-sm text-ink flex-1 truncate">{chapter.title}</span>
                <button
                  onClick={() => { setEditingChapterId(chapter.id); setEditTitle(chapter.title) }}
                  className="opacity-0 group-hover:opacity-100 text-ink/40 hover:text-plum transition-opacity p-1"
                  aria-label={`Rename ${chapter.title}`}
                >
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                  </svg>
                </button>
                <button
                  onClick={() => deleteChapter(chapter.id)}
                  className="opacity-0 group-hover:opacity-100 text-ink/40 hover:text-red-400 transition-opacity p-1"
                  aria-label={`Delete ${chapter.title}`}
                >
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </>
            )}
          </div>

          {/* Pages */}
          <div className="flex flex-col gap-0.5 pl-3 border-l border-fold/60">
            {chapter.pages.map((page, idx) => (
              <button
                key={page.id}
                onClick={() => onNavigate(page.id)}
                className={`flex items-center justify-between text-left px-2 py-1.5 rounded-lg text-xs font-nunito transition-colors group/page ${
                  currentPageId === page.id
                    ? 'bg-plum/10 text-plum font-semibold'
                    : 'text-ink/60 hover:bg-fold/40 hover:text-ink'
                }`}
              >
                <span>Page {idx + 1}</span>
                <span className="text-ink/30 text-[10px]">{LAYOUT_LABELS[page.layout]}</span>
              </button>
            ))}

            {/* Add page */}
            <AddPageButton onAdd={layout => addPage(chapter.id, layout)} />
          </div>
        </div>
      ))}

      {/* Add chapter */}
      {addingChapter ? (
        <form
          className="flex gap-1 mt-2"
          onSubmit={e => { e.preventDefault(); addChapter() }}
        >
          <input
            autoFocus
            value={newChapterTitle}
            onChange={e => setNewChapterTitle(e.target.value)}
            placeholder="Chapter title"
            className="input-field text-sm py-1 flex-1"
          />
          <button type="submit" className="btn-primary text-xs px-2 py-1">Add</button>
          <button type="button" onClick={() => setAddingChapter(false)} className="btn-ghost text-xs px-2 py-1">✕</button>
        </form>
      ) : (
        <button
          onClick={() => setAddingChapter(true)}
          className="mt-2 flex items-center gap-1.5 font-nunito text-sm text-plum hover:text-plum/70 transition-colors"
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

function AddPageButton({ onAdd }: { onAdd: (layout: typeof LAYOUTS[number]) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-1 font-nunito text-xs text-ink/40 hover:text-plum px-2 py-1 transition-colors"
      >
        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.5v15m7.5-7.5h-15" />
        </svg>
        Add page
      </button>
      {open && (
        <div className="absolute left-0 top-full mt-1 bg-white border border-fold rounded-xl shadow-lg z-20 py-1 min-w-[130px]">
          {LAYOUTS.map(l => (
            <button
              key={l}
              onClick={() => { onAdd(l); setOpen(false) }}
              className="w-full text-left px-3 py-1.5 font-nunito text-xs text-ink hover:bg-blush/30 transition-colors"
            >
              {LAYOUT_LABELS[l]}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
