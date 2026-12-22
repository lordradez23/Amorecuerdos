# Product — Amorecuerdos ("Our Pages")

## Purpose
A private, shared digital scrapbook for exactly two people (couples). Each pair gets one album where they collaboratively store photos, videos, captions, and stories organized into chapters and pages — styled like a physical photo album.

## Key Features
- **Paired accounts**: One album per couple; both must accept a partner request before the album is created
- **Partner invitation**: Two flows — username search + invite, or shareable invite link (token-based, expires)
- **Album structure**: Album → Chapters → Pages (layouts: single/two/three/four slots) → Memories
- **Memories**: Each memory holds a photo or video, caption, story, date, place, and a random tilt for a scrapbook feel
- **Memory notes**: Each partner can add a private note to any memory
- **Soft delete / Bin**: Chapters, pages, and memories use `deleted_at` for recoverable deletion
- **Media storage**: Private Supabase Storage buckets (`originals`, `thumbs`, `avatars`); no public URLs
- **Signed URLs**: Media accessed via short-lived signed URLs from `/api/signed-url`
- **Upload pipeline**: Client-side image compression → server-side upload route → sharp thumbnail generation
- **Backup/export**: `/api/backup` route for album data export (JSZip)
- **On This Day**: Surface memories by calendar date
- **Timeline & Search**: Modal-based timeline view and full-text search across memories
- **Chapter sidebar**: Navigation between chapters within the album

## Target Users
Couples who want a private, intimate shared memory space — not a social network. No public profiles, no feeds, no third-party visibility.

## Privacy Model
- Row Level Security (RLS) on every table — queries return 0 rows for non-members
- Storage policies mirror RLS: only album members can read originals/thumbs
- Visiting another couple's album URL returns 404, not a permission error
- Anon users can only read a single pending invite token row (for the invite acceptance flow)
