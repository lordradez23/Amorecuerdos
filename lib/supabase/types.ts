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
        Relationships: []
      }
      partner_requests: {
        Row: {
          id: string
          from_user: string
          to_user: string | null
          status: 'pending' | 'accepted' | 'declined' | 'cancelled'
          created_at: string
        }
        Insert: {
          id?: string
          from_user: string
          to_user: string
          status?: 'pending' | 'accepted' | 'declined' | 'cancelled'
          created_at?: string
        }
        Update: {
          status?: 'pending' | 'accepted' | 'declined' | 'cancelled'
        }
        Relationships: [
          { foreignKeyName: 'partner_requests_from_user_fkey'; columns: ['from_user']; isOneToOne: false; referencedRelation: 'profiles'; referencedColumns: ['id'] },
          { foreignKeyName: 'partner_requests_to_user_fkey'; columns: ['to_user']; isOneToOne: false; referencedRelation: 'profiles'; referencedColumns: ['id'] },
        ]
      }
      albums: {
        Row: {
          id: string
          title: string
          cover_photo: string | null
          cloth_colour: string
          member_a: string
          member_b: string | null
          together_since: string | null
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
          together_since?: string | null
        }
        Relationships: [
          { foreignKeyName: 'albums_member_a_fkey'; columns: ['member_a']; isOneToOne: false; referencedRelation: 'profiles'; referencedColumns: ['id'] },
          { foreignKeyName: 'albums_member_b_fkey'; columns: ['member_b']; isOneToOne: false; referencedRelation: 'profiles'; referencedColumns: ['id'] },
        ]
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
        Relationships: [
          { foreignKeyName: 'chapters_album_id_fkey'; columns: ['album_id']; isOneToOne: false; referencedRelation: 'albums'; referencedColumns: ['id'] },
        ]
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
        Relationships: [
          { foreignKeyName: 'pages_chapter_id_fkey'; columns: ['chapter_id']; isOneToOne: false; referencedRelation: 'chapters'; referencedColumns: ['id'] },
        ]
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
        Relationships: [
          { foreignKeyName: 'memories_page_id_fkey'; columns: ['page_id']; isOneToOne: false; referencedRelation: 'pages'; referencedColumns: ['id'] },
        ]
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
        Relationships: [
          { foreignKeyName: 'memory_notes_memory_id_fkey'; columns: ['memory_id']; isOneToOne: false; referencedRelation: 'memories'; referencedColumns: ['id'] },
          { foreignKeyName: 'memory_notes_author_id_fkey'; columns: ['author_id']; isOneToOne: false; referencedRelation: 'profiles'; referencedColumns: ['id'] },
        ]
      }
      letters: {
        Row: { id: string; album_id: string; author_id: string; body: string; photo: string | null; opens_at: string; told_at: string | null; created_at: string }
        Insert: { album_id: string; author_id: string; body: string; photo?: string | null; opens_at: string }
        Update: Record<never, never>
        Relationships: [
          { foreignKeyName: 'letters_album_id_fkey'; columns: ['album_id']; isOneToOne: false; referencedRelation: 'albums'; referencedColumns: ['id'] },
          { foreignKeyName: 'letters_author_id_fkey'; columns: ['author_id']; isOneToOne: false; referencedRelation: 'profiles'; referencedColumns: ['id'] },
        ]
      }
    }
    Views: Record<never, never>
    Functions: {
      find_partner: { Args: { name: string }; Returns: { id: string; username: string; display_name: string }[] }
      save_push_subscription: { Args: { endpoint: string; p256dh: string; auth: string; time_zone: string }; Returns: undefined }
      remove_push_subscription: { Args: { endpoint: string }; Returns: undefined }
      notify_partner: { Args: { photo_count: number }; Returns: string | null }
      notify_note: { Args: { note_id: string }; Returns: string | null }
      sealed_letters: { Args: Record<never, never>; Returns: { id: string; author_id: string; opens_at: string }[] }
      notify_letter: { Args: { letter_id: string }; Returns: string | null }
      confirm_push: { Args: Record<never, never>; Returns: string | null }
      take_push_job: { Args: { job: string }; Returns: unknown }
      name_partner: { Args: { nickname: string }; Returns: undefined }
      restore_memory: { Args: { memory_id: string }; Returns: undefined }
      accept_request: { Args: { request_id: string }; Returns: string }
    }
    Enums: Record<never, never>
    CompositeTypes: Record<never, never>
  }
}
