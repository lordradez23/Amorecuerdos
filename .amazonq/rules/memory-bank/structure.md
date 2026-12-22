# Structure — Amorecuerdos ("Our Pages")

## Directory Layout

```
Amorecuerdos/
├── app/                        # Next.js App Router
│   ├── layout.tsx              # Root layout (html/body, metadata)
│   ├── page.tsx                # Root redirect → /sign-in or /add-partner
│   ├── globals.css             # Global styles + Tailwind base
│   ├── (auth)/                 # Route group: unauthenticated pages
│   │   ├── layout.tsx          # Auth layout wrapper
│   │   ├── sign-in/page.tsx
│   │   ├── sign-up/page.tsx
│   │   ├── reset-password/page.tsx
│   │   └── update-password/page.tsx
│   ├── (app)/                  # Route group: authenticated pages
│   │   ├── layout.tsx          # Server guard — redirects to /sign-in if no user
│   │   ├── add-partner/
│   │   │   ├── page.tsx        # Server component: loads user state
│   │   │   └── AddPartnerClient.tsx  # Client: username search + invite link UI
│   │   └── album/[albumId]/
│   │       ├── page.tsx        # Server: full data fetch (chapters/pages/memories/notes/signed URLs)
│   │       ├── AlbumShell.tsx  # Client: top-level album state + UI orchestration
│   │       └── cover/          # Cover photo sub-route
│   ├── invite/[token]/
│   │   └── page.tsx            # Invite token acceptance page
│   └── api/
│       ├── upload/route.ts     # POST: auth check → membership check → sharp → storage upload
│       ├── signed-url/route.ts # POST: generate short-lived signed URL for a storage path
│       └── backup/route.ts     # POST: export album data as ZIP (JSZip)
│
├── components/
│   ├── auth/
│   │   └── SignOutButton.tsx   # Client component: Supabase sign-out
│   ├── ui/
│   │   ├── Field.tsx           # Reusable labeled input/textarea
│   │   └── Modal.tsx           # Base modal wrapper
│   ├── album/
│   │   ├── AlbumCover.tsx      # Cover photo display + edit
│   │   ├── PageLayout.tsx      # Renders a page with 1–4 memory slots
│   │   ├── PageSpread.tsx      # Two-page spread view
│   │   ├── ChapterSidebar.tsx  # Chapter navigation sidebar
│   │   ├── MemoryModal.tsx     # View/edit a single memory
│   │   ├── BinModal.tsx        # Soft-deleted items recovery
│   │   ├── OnThisDayModal.tsx  # Memories matching today's date
│   │   ├── SearchModal.tsx     # Full-text memory search
│   │   ├── TimelineModal.tsx   # Chronological memory timeline
│   │   ├── bin/                # Bin sub-components
│   │   ├── search/             # Search sub-components
│   │   └── timeline/           # Timeline sub-components
│   └── upload/
│       ├── Uploader.tsx        # Upload UI (drag-drop / file picker)
│       └── useUploader.ts      # Upload hook: compress → POST /api/upload → update DB
│
├── lib/
│   ├── supabase/
│   │   ├── client.ts           # Browser Supabase client (createBrowserClient)
│   │   ├── server.ts           # Server Supabase client (createServerClient + cookies)
│   │   └── types.ts            # Full Database type definitions (hand-maintained)
│   └── utils/
│       ├── clothColours.ts     # Album cloth colour palette constants
│       ├── fileValidation.ts   # File type/size validation helpers
│       └── imageCompression.ts # Client-side canvas-based image compression
│
├── supabase/migrations/
│   ├── 001_stage1.sql          # Tables, RLS, indexes, is_album_member() function
│   ├── 002_stage2_storage.sql  # Storage bucket policies
│   └── 003_stage3_bin.sql      # Soft-delete / bin support
│
├── middleware.ts               # Edge auth guard: unauthenticated → /sign-in; auth on /sign-in → /add-partner
├── next.config.js
├── tailwind.config.js
├── postcss.config.js
└── tsconfig.json
```

## Architectural Patterns

### Server / Client split
- Route group `(app)/` layout is a **server component** that performs the auth redirect
- Page-level server components do all Supabase data fetching and pass serialized props to client shells
- Client shells (e.g. `AlbumShell.tsx`) own interactive state; they never call Supabase directly for reads — they receive initial data as props and mutate via Supabase browser client or API routes

### Two Supabase clients
- `lib/supabase/server.ts` — async, cookie-based, used in Server Components and Route Handlers for auth-aware reads
- `lib/supabase/client.ts` — browser singleton, used in Client Components for mutations and realtime
- API routes that need storage writes use the **service role** client (`createClient` from `@supabase/supabase-js`) to bypass RLS

### Data hierarchy
`albums` → `chapters` → `pages` → `memories` → `memory_notes`
All fetched in a single nested Supabase select on the album page; filtered/sorted in JS after fetch.

### Soft delete
Chapters, pages, and memories have a `deleted_at` timestamp. Queries filter `is('deleted_at', null)`; the Bin modal surfaces deleted items for recovery.

### Storage paths
`originals/{albumId}/{memoryId}/original.{ext}`
`thumbs/{albumId}/{memoryId}/thumb.jpg`
Media is never served via public URL — always via short-lived signed URLs from `/api/signed-url` or pre-generated server-side on page load.
