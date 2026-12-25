export interface Memory {
  id: string; page_id: string; slot: number; caption: string | null; story: string | null
  memory_date: string | null; place: string | null
  media_url: string | null; thumb_url: string | null
  media_type: 'photo' | 'video' | null; tilt: number; deleted_at: string | null; created_at: string
}

export interface Note { id: string; author_id: string; note: string; memory_id: string; created_at: string }

export interface PageData {
  id: string; position: number
  layout: 'single' | 'two' | 'three' | 'four'
  memories: Memory[]
}

/** A place for one photo on a page */
export interface SlotRef { pageId: string; slot: number }

export interface Chapter { id: string; title: string; position: number; pages: PageData[] }
