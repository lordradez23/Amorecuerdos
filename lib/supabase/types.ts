export type Json = string | number | boolean | null | { [key: string]: Json } | Json[]

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          username: string
          display_name: string
          avatar_url: string | null
          created_at: string
        }
        Insert: {
          id: string
          username: string
          display_name: string
          avatar_url?: string | null
          created_at?: string
        }
        Update: {
          username?: string
          display_name?: string
          avatar_url?: string | null
        }
      }
      partner_requests: {
        Row: {
          id: string
          from_user: string
          to_user: string | null
          invite_token: string | null
          status: 'pending' | 'accepted' | 'declined' | 'cancelled'
          expires_at: string
          created_at: string
        }
        Insert: {
          id?: string
          from_user: string
          to_user?: string | null
          invite_token?: string | null
          status?: 'pending' | 'accepted' | 'declined' | 'cancelled'
          expires_at: string
          created_at?: string
        }
        Update: {
          status?: 'pending' | 'accepted' | 'declined' | 'cancelled'
        }
      }
      albums: {
        Row: {
          id: string
          title: string
          cover_photo: string | null
          cloth_colour: string
          member_a: string
          member_b: string
          created_at: string
        }
        Insert: {
          id?: string
          title: string
          cover_photo?: string | null
          cloth_colour?: string
          member_a: string
          member_b: string
          created_at?: string
        }
        Update: {
          title?: string
          cover_photo?: string | null
          cloth_colour?: string
        }
      }
      chapters: {
        Row: {
          id: string
          album_id: string
          title: string
          position: number
          deleted_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          album_id: string
          title: string
          position: number
          deleted_at?: string | null
          created_at?: string
        }
        Update: {
          title?: string
          position?: number
          deleted_at?: string | null
        }
      }
      pages: {
        Row: {
          id: string
          chapter_id: string
          position: number
          layout: 'single' | 'two' | 'three' | 'four'
          deleted_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          chapter_id: string
          position: number
          layout: 'single' | 'two' | 'three' | 'four'
          deleted_at?: string | null
          created_at?: string
        }
        Update: {
          position?: number
          layout?: 'single' | 'two' | 'three' | 'four'
          deleted_at?: string | null
        }
      }
      memories: {
        Row: {
          id: string
          page_id: string
          slot: number
          media_url: string | null
          media_type: 'photo' | 'video' | null
          thumb_url: string | null
          caption: string | null
          story: string | null
          memory_date: string | null
          place: string | null
          tilt: number
          deleted_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          page_id: string
          slot: number
          media_url?: string | null
          media_type?: 'photo' | 'video' | null
          thumb_url?: string | null
          caption?: string | null
          story?: string | null
          memory_date?: string | null
          place?: string | null
          tilt?: number
          deleted_at?: string | null
          created_at?: string
        }
        Update: {
          media_url?: string | null
          media_type?: 'photo' | 'video' | null
          thumb_url?: string | null
          caption?: string | null
          story?: string | null
          memory_date?: string | null
          place?: string | null
          tilt?: number
          deleted_at?: string | null
        }
      }
      memory_notes: {
        Row: {
          id: string
          memory_id: string
          author_id: string
          note: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          memory_id: string
          author_id: string
          note: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          note?: string
          updated_at?: string
        }
      }
    }
  }
}
