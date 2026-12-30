# Amorecuerdos

> A private, shared digital photo album built for exactly two people. No feeds, no followers, no public profiles — just you and your partner filling a book together.

---

## Table of Contents

- [What this is](#what-this-is)
- [How it works](#how-it-works)
- [Tech stack](#tech-stack)
- [Architecture overview](#architecture-overview)
- [Project structure](#project-structure)
- [Database schema](#database-schema)
- [Privacy & security model](#privacy--security-model)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Running locally](#running-locally)
- [Deployment](#deployment)
- [Features in depth](#features-in-depth)
- [Upload pipeline](#upload-pipeline)
- [MCP & CLI tools](#mcp--cli-tools)
- [Development commands](#development-commands)
- [Estimated costs](#estimated-costs)

---

## What this is

Amorecuerdos is a scrapbook app styled after a physical photo album. Each person gets their own album when they sign up. Once they connect by username, the two albums are combined into one they share — structured into chapters, pages and memories.

Every photo sits inside a white print border with photo corners and a slight random tilt. Captions are written in a handwriting font. Pages turn with a gentle animation. On desktop you see a two-page spread with a centre fold shadow; on mobile you see one page at a time and swipe to turn.

Nothing here is social. There are no likes, no comments from strangers, no discovery features. The only people who can ever see the album are the two members.

---

## How it works

```
Sign up → Start your album → Find your partner → Fill it together
```

1. **Sign up** — each person creates an account with a name, unique username, email and password.
2. **Add partner** — whenever you're ready, search for your partner's username from your album and send a request. When they accept, your albums are combined.
3. **Build the album** — create chapters, add pages with 1–4 photo slots, upload memories, write captions and stories.
4. **Navigate** — arrow keys or swipe to turn pages. Search, timeline and "On This Day" to rediscover memories.
5. **Stay private** — every query is gated by Row Level Security. A third person visiting your album URL gets a 404.

---

## Tech stack

| Layer | Technology | Why |
|---|---|---|
| Framework | Next.js 15 — App Router | Server components for data fetching, client components for interactivity |
| Language | TypeScript 5 | End-to-end type safety from DB types to component props |
| Styling | Tailwind CSS 3 | Design tokens for the colour palette, custom shadows and animations |
| Auth | Supabase Auth | Email/password, password reset, session cookies via `@supabase/ssr` |
| Database | Supabase (PostgreSQL 15) | RLS policies, security-definer functions, soft-delete pattern |
| Storage | Supabase Storage | Three private buckets — originals, thumbs, avatars |
| Image processing | sharp (Node.js) | Server-side EXIF strip, auto-rotate, JPEG re-encode |
| Archive export | JSZip | In-memory ZIP of all originals + JSON manifest |
| Deployment | Vercel | Edge middleware for auth redirects, serverless API routes |

---

## Architecture overview

```
Browser
  │
  ├── Server Components (Next.js App Router)
  │     └── Fetch data from Supabase using server client (cookie-based auth)
  │         Pre-generate signed URLs for all media on page load
  │         Pass serialised props down to client shells
  │
  ├── Client Shells (AlbumShell, PartnerModal, …)
  │     └── Own all interactive state
  │         Mutate via Supabase browser client or API routes
  │         Never call Supabase directly for reads after initial load
  │
  └── API Routes (/api/upload, /api/signed-url, /api/backup)
        └── Auth check → membership check → business logic
            Upload route writes to storage as the signed-in user, under the storage policies
            Backup route streams a ZIP using JSZip, downloading as the signed-in user
```

### Supabase clients

| Client | File | Used in | Auth method |
|---|---|---|---|
| Browser client | `lib/supabase/client.ts` | Client components | Session cookie |
| Server client | `lib/supabase/server.ts` | Server components, route handlers | Cookie store via `next/headers` |

The app doesn't use the service role key. If that ever changes, keep it inside `/api/` route handlers.

---

## Project structure

```
Amorecuerdos/
│
├── app/
│   ├── layout.tsx                  ← Root layout — html/body, metadata
│   ├── page.tsx                    ← Root redirect → your album
│   ├── globals.css                 ← Tailwind base + custom component classes
│   │
│   ├── (auth)/                     ← Unauthenticated route group
│   │   ├── layout.tsx              ← Centred card layout with background gradient
│   │   ├── sign-in/page.tsx
│   │   ├── sign-up/page.tsx
│   │   ├── reset-password/page.tsx
│   │   └── update-password/page.tsx
│   │
│   ├── (app)/                      ← Authenticated route group
│   │   ├── layout.tsx              ← Server guard — redirects to /sign-in if no session
│   │   └── album/[albumId]/
│   │       ├── page.tsx            ← Server: full data fetch (chapters/pages/memories/notes/signed URLs)
│   │       └── AlbumShell.tsx      ← Client: top-level album state + all modal wiring
│   │
│   └── api/
│       ├── upload/route.ts         ← POST: auth → membership → sharp → storage upload
│       ├── signed-url/route.ts     ← GET: generate 1-hour signed URL for a storage path
│       └── backup/route.ts         ← GET: stream ZIP of all originals + album.json
│
├── components/
│   ├── album/
│   │   ├── AlbumCover.tsx          ← Cloth texture cover, title edit, colour picker
│   │   ├── ClothTheme.tsx          ← Matches buttons and the status bar to the cover
│   │   ├── FullPhoto.tsx           ← A photo shown only once it is sharp
│   │   ├── PageSpread.tsx          ← Two-page spread (1024px and up) / single page (smaller)
│   │   ├── PageLayout.tsx          ← Renders 1–4 memory slots per page
│   │   ├── ChapterSidebar.tsx      ← Chapter/page navigation + add/rename/delete
│   │   ├── PartnerModal.tsx        ← Find a partner, send / accept / decline requests
│   │   ├── PhotoViewer.tsx         ← Full-screen photos and videos, swiped through
│   │   ├── MemoryModal.tsx         ← Details of a memory: caption, story, date, place
│   │   ├── NotesModal.tsx          ← The conversation under a photo
│   │   ├── LettersModal.tsx        ← Letters that stay sealed until a date
│   │   ├── TogetherCounter.tsx     ← How long you've been together, on the cover
│   │   ├── SearchModal.tsx         ← Live search across captions, stories, places, dates
│   │   ├── TimelineModal.tsx       ← Memories grouped by day
│   │   ├── OnThisDayModal.tsx      ← Memories from same calendar date in past years
│   │   └── BinModal.tsx            ← Soft-deleted items — restore or permanently delete
│   ├── auth/
│   │   └── SignOutButton.tsx
│   ├── ui/
│   │   ├── Modal.tsx               ← Base modal — Escape key, scroll lock, backdrop click
│   │   └── Field.tsx               ← Labelled input / textarea primitive
│   └── upload/
│       ├── Uploader.tsx            ← Drag-drop / file picker UI with progress rows
│       └── useUploader.ts          ← Upload hook: validate → compress → POST → update DB
│
├── lib/
│   ├── supabase/
│   │   ├── client.ts               ← createBrowserClient<Database>
│   │   ├── server.ts               ← createServerClient<Database> (async, cookie-based)
│   │   └── types.ts                ← Full Database type definitions (hand-maintained)
│   └── utils/
│       ├── clothColours.ts         ← Six cloth colour constants
│       ├── fileValidation.ts       ← Type + size validation, error messages
│       └── imageCompression.ts     ← Canvas-based client-side compress + thumbnail
│
├── supabase/
│   └── migrations/
│       ├── 001_stage1.sql          ← Tables, enums, RLS policies, is_album_member()
│       ├── 002_stage2_storage.sql  ← Storage bucket policies
│       ├── 003_stage3_bin.sql      ← Bin view
│       ├── 004_private_for_two.sql ← Sign-up allowlist, tighter access
│       ├── 005_solo_albums.sql     ← Album at sign-up, partner search, combining albums
│       ├── 006_live_updates.sql    ← Live updates between the two of you
│       ├── 007_album_name.sql      ← New albums are called Amorecuerdos
│       ├── 008_bin_fixes.sql       ← Restoring photos, deleting their files
│       ├── 009_notifications.sql   ← Phone notifications and the morning reminder
│       ├── 010_confirm_push.sql    ← The notification you get when turning them on
│       ├── 011_note_replies.sql    ← Any number of notes each, and telling the other person
│       ├── 012_together_and_letters.sql ← The day you got together, and sealed letters
│       └── 013_nicknames.sql       ← Each person names the other
│
├── middleware.ts                   ← Edge auth guard: unauthed → /sign-in; authed on /sign-in → /
├── next.config.js
├── tailwind.config.js
├── tsconfig.json
└── .env.local                      ← Never commit this
```

---

## Database schema

### Tables

```
profiles
  id            uuid  PK → auth.users.id
  username      text  UNIQUE — lowercase, letters/numbers/underscores
  display_name  text
  avatar_url    text  (nullable)
  created_at    timestamptz

partner_requests
  id            uuid  PK
  from_user     uuid  → profiles.id
  to_user       uuid  → profiles.id
  status        enum  pending | accepted | declined | cancelled
  created_at    timestamptz

albums
  id            uuid  PK
  title         text
  cover_photo   text  (storage path in originals bucket)
  cloth_colour  text  (hex value)
  together_since date
  member_a      uuid  → profiles.id
  member_b      uuid  → profiles.id  (null until a partner accepts)
  created_at    timestamptz
  CONSTRAINT: member_a <> member_b

chapters
  id            uuid  PK
  album_id      uuid  → albums.id
  title         text
  position      int
  deleted_at    timestamptz  (soft delete)
  created_at    timestamptz

pages
  id            uuid  PK
  chapter_id    uuid  → chapters.id
  position      int
  layout        enum  single | two | three | four
  deleted_at    timestamptz  (soft delete)
  created_at    timestamptz

memories
  id            uuid  PK
  page_id       uuid  → pages.id
  slot          int   CHECK 1–4
  media_url     text  (storage path in originals bucket)
  media_type    enum  photo | video
  thumb_url     text  (storage path in thumbs bucket)
  caption       text
  story         text
  memory_date   date
  place         text
  tilt          float  (random –3 to +3 degrees, set on upload)
  deleted_at    timestamptz  (soft delete — bin for 30 days)
  created_at    timestamptz

memory_notes
  id            uuid  PK
  memory_id     uuid  → memories.id
  author_id     uuid  → profiles.id
  note          text
  created_at    timestamptz
  updated_at    timestamptz
  (any number per person; 1 to 1000 characters)
```

### Key function

```sql
-- Returns true if the current user is a member of the given album.
-- Used in every RLS policy. security definer so it can read albums table.
create function public.is_album_member(album_id uuid) returns boolean
```

### RLS policy summary

| Table | Who can read | Who can write |
|---|---|---|
| `profiles` | Yourself, your partner, and people you have a request with | Owner only |
| `partner_requests` | `from_user` or `to_user` | `from_user` (insert), either party (status only) |
| `albums` | Members only | Members (title, cover, colour and `together_since` only); created at sign-up |
| `chapters` | Album members | Album members |
| `pages` | Album members | Album members |
| `memories` | Album members | Album members |
| `memory_notes` | Album members | Author only |
| `letters` | Author; the other person once `opens_at` has passed | Author only, until it opens |

Signed-out visitors can't read any table. `find_partner(name)` returns a profile only for an exact username. `accept_request(request_id)` moves the accepter's chapters into the sender's album and shares it, in one transaction. Moved photos keep their original storage folder, so the storage policies also check access through the memory.

---

## Privacy & security model

**Row Level Security** is enabled on every table. Every policy calls `is_album_member(album_id)` which is a `security definer` function — it runs with elevated privileges so it can check the `albums` table, but it only ever returns a boolean. No data leaks through it.

**Storage** mirrors RLS. The `originals` and `thumbs` bucket policies check that the first path segment (the album ID) belongs to an album the current user is a member of. The `avatars` bucket allows any authenticated user to read, but only the owner can write to their own folder.

**Signed URLs** are the only way to access media. No bucket is public. Every URL expires after 1 hour. The server pre-generates signed URLs on page load and the client fetches new ones on demand via `/api/signed-url`.

**404 not 403** — if a user visits `/album/[id]` and is not a member, the server component calls `notFound()`. The response is a 404 page, not a permission error. This prevents leaking the existence of the album.

**EXIF stripping** — every uploaded image passes through `sharp` on the server before being written to storage. GPS coordinates, camera model, timestamps and all other EXIF metadata are removed from the stored copy. Videos are stored as they are, so any location data in them is kept.

---

## Getting started

### 1. Create a Supabase project

1. Go to [supabase.com](https://supabase.com) → New project
2. Wait for it to provision (about 60 seconds)
3. Go to **Settings → API** and copy:
   - Project URL
   - `anon` public key

### 2. Run the migrations

Open **SQL Editor** in the Supabase dashboard and run each file in order. Paste the full contents and click **Run** — do not skip any file.

```
supabase/migrations/001_stage1.sql        ← Run first
supabase/migrations/002_stage2_storage.sql ← Run second
supabase/migrations/003_stage3_bin.sql     ← Run third
supabase/migrations/004_private_for_two.sql ← Run fourth
supabase/migrations/005_solo_albums.sql    ← Run fifth
supabase/migrations/006_live_updates.sql   ← Run sixth
supabase/migrations/007_album_name.sql     ← Run seventh
supabase/migrations/008_bin_fixes.sql      ← Run eighth
supabase/migrations/009_notifications.sql  ← Run ninth
supabase/migrations/010_confirm_push.sql   ← Run tenth
supabase/migrations/011_note_replies.sql   ← Run eleventh
supabase/migrations/012_together_and_letters.sql ← Run twelfth
supabase/migrations/013_nicknames.sql      ← Run thirteenth
```

The second file also creates the three private storage buckets.

### 3. Add your two email addresses

Only emails on this list can create an account. Until you add them, nobody can sign up. Run this in the **SQL Editor** with your real addresses, in lowercase. Don't save them in a migration file: this repo is public.

```sql
insert into private.allowed_emails (email) values
  ('you@example.com'),
  ('partner@example.com');
```

### 4. Configure auth redirect URLs

In Supabase dashboard → **Authentication → URL Configuration**, add:

```
http://localhost:3000/**
```

When you deploy to Vercel, add your production URL here too.

### 5. Decide on email confirmation

Supabase's built-in email service only delivers to members of your Supabase organisation, so your partner won't get a confirmation email from it. Either:

- turn off **Confirm email** in the Authentication settings for the Email provider, then both sign up straight away so nobody else can claim your addresses, or
- set up your own SMTP provider in Supabase. Password reset emails to your partner need this too.

---

## Environment variables

Create a `.env.local` file in the project root. Never commit this file.

```bash
# Supabase — get these from Settings → API in your Supabase dashboard
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

```

`VAPID_PRIVATE_KEY` signs notifications and is only needed where the app is hosted. `npm run setup:push` creates it and stores it in Vercel. Never expose it to the browser.

`NEXT_PUBLIC_` variables are safe to expose to the browser. Never add the `service_role` key here: the app doesn't need it.

---

## Running locally

```bash
# Install dependencies
npm install

# Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The root page redirects to `/sign-in` if you are not authenticated, or to your album if you are.

### First-time flow

1. Visit `localhost:3000` → redirected to `/sign-in`
2. Click **Create account** → fill in name, username, email, password
3. Lands on your own album, ready to use
4. Click **Add your other half**, search your partner's username and send a request. When they accept, both albums are combined
5. Click **Open album** on the cover to enter the spread view
6. Add a chapter → add a page → click an empty slot → upload a photo

---

## Deployment

### Vercel

```bash
# Log in to Vercel
vercel login

# Deploy to production
vercel --prod
```

Add these environment variables in the Vercel dashboard under **Settings → Environment Variables**:

```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
```

After deploying, go back to Supabase → **Authentication → URL Configuration** and add:

```
https://your-app.vercel.app/**
```

### Emptying the bin

Nothing to set up. Each time an album opens, `/api/empty-bin` deletes whatever has been in its bin for more than 30 days, including the files in storage.

---

## Features in depth

### Authentication
- Email and password sign-up with name, unique username validation (lowercase, letters/numbers/underscores, min 3 chars)
- Sign in, sign out, forgot password (email link), update password
- Session managed via `@supabase/ssr` — cookies set server-side, refreshed by middleware on every request

### Finding your partner

Everyone starts with their own album. **Add your other half** (on the cover and in the top bar) opens a search by exact username. The other person must already have an account.

They see the request in the same place next time they load their album. If they accept, their chapters are added after the sender's, the sender's title and cover are kept, and both people share one album. This can't be undone.

You can have one sent request at a time, and cancel it whenever you like.

### Album cover
- The cover colour also sets the app's accent (`--plum`), darkened on pale cloths so it stays readable
- Cloth texture rendered via CSS `repeating-linear-gradient` — no image assets needed
- Six colour options: Midnight Plum `#6B4A64`, Sage Green `#A8B7A5`, Dusty Blush `#E8CBD2`, Slate Grey `#7A7A8C`, Warm Ivory `#E8E0D0`, Deep Teal `#3D6B6B`
- Cover photo with white print border, photo corner overlays and a 1-degree tilt
- Title and colour editable at any time — saved to the `albums` table

### Album spread
- 1024px and up: two-page spread beside the chapter list, with inset shadows at the fold
- Below 1024px: one page at a time; the chapter list slides over the page
- Below 1024px: Chapters, Search, Timeline, On This Day and Letters move to a tab bar at the bottom
- The "More options" menu is grouped at every size: your album (cover, backup, bin), this device (notifications, install), and your account (sign out)
- The page keeps its shape and scales to the space available. Pages are portrait, so two photos stack
- Page-turn: opacity fade transition (0.35s) — respects `prefers-reduced-motion` via CSS media query in `globals.css`
- Navigation: arrow keys (keyboard event listener on `window`), Previous/Next buttons, touch swipe (50px threshold)

### Chapters and pages
- Chapters have a title and a position. Rename or soft-delete via the buttons beside the title (shown on hover on large screens). Deleting asks first
- Pages have a layout (1–4 slots) and a position within their chapter. Add via **Add page** in the sidebar
- The sidebar shows all chapters and pages. The current page is highlighted. Clicking any page navigates to it. Pages are numbered through the whole album, and show how many of their slots are filled

### Memories
- Each memory occupies one slot on a page (slot 1–4)
- On upload, a random tilt between –3 and +3 degrees is assigned and stored in the DB
- Photos render with `shadow-print` (white border effect via box-shadow) and four corner tab overlays
- Clicking a memory opens `PhotoViewer` full screen, to swipe through the whole album. **Details** opens `MemoryModal`: edit caption/story/date/place, or move it to the bin
- **Leave a note** under the photo opens `NotesModal`, a conversation stored in `memory_notes`. Photos with notes show a count on the page, and each note notifies the other person
- Soft-delete sends the memory to the bin (`deleted_at` timestamp set). It disappears from the page but is recoverable for 30 days

### Search
- Live search over the loaded album: caption, story, place and date ("2025", "december", "2025-12-24")
- Results include thumbnail, caption, place and date
- Clicking a result navigates to the page containing that memory and closes the modal

### Timeline
- Memories grouped client-side by day (25 December 2026), newest first
- Those without a `memory_date` go under the day they were added, marked **Date added**
- Clicking any thumbnail navigates to that page

### Together since
- **Edit cover** has the day you got together. The cover counts the years, months and days since, and the days until the next year

### Nicknames
- In **Edit cover** each person can give the other a nickname. It replaces their display name everywhere, for both, including notifications. Left empty, it goes back to the name they signed up with

### Letters
- A letter has text, an optional photo and an opening date (midnight where the author is). It can be deleted while sealed, but not changed
- Until then the reader can only learn that it exists and when it opens (`sealed_letters()`). Its text and photo are kept back by row level security, not by the page
- Photos are in the private `letters` bucket under the author's id, because everything under the album's id is readable by both
- The reader is notified when it is sealed, and at 8 in the morning on the day it opens (`send_opened_letters`, hourly)

### Back button
- Anything that opens over the album calls `useBack`, so the phone's Back button closes the newest one instead of leaving the app

### On This Day
- Filters memories where `month-day` matches today's date and `year < current year`
- Shows years ago, caption, story excerpt and place for each match
- Friendly empty state when nothing matches

### Bin
- Lists deleted chapters, pages and memories. Things inside a deleted page or chapter come back, or go, with it
- Shows days remaining before permanent deletion
- Restore: a memory returns to its spot, or to a free one (or a new page) if that has been filled since
- Permanent delete: asks first, then deletes the rows and the files in storage

### Backup
- `GET /api/backup?albumId=...` — auth + membership check, then:
  1. Fetches all chapters/pages/memories/notes from the DB
  2. Builds a JSON manifest with full metadata
  3. Downloads the cover and every original as the signed-in user, trying each three times. If any still fail, the ZIP's name ends in `-INCOMPLETE` and it lists them
  4. Packages everything into a ZIP using JSZip
  5. Streams the ZIP as a download with a dated filename

---

### Android app

The site installs as an app: open it in Chrome and tap **Install app** (sign-in page or More options menu). `app/manifest.webmanifest/route.ts` describes it, in the cover's colour (kept in the `cloth` cookie) because Android takes the colour of its bottom bar from there, and `public/sw.js` shows an offline page when there is no connection. Nothing private is stored on the phone by the service worker.

### Sharing from the gallery

Once installed, the app is in Android's Share menu for photos and videos. `public/sw.js` catches them, and `ShareModal` asks which chapter they belong in. Phones that installed the app earlier may need to reinstall it to get this.

### Notifications

The album offers them until each person turns them on or closes the bar; they are also under More options → Notifications. Turning them on sends one straight away (`010_confirm_push.sql`), to show that they get through. They are for new photos, notes, and a reminder at 8 in the morning when there are memories from that day.

The database (`009_notifications.sql`) decides who to tell and leaves a job that can be collected once. `/api/push` collects and sends it. New photos are announced by the phone that added them; the reminder runs hourly with `pg_cron`, for whoever's clock says 8.

Set it up once with `npm run setup:push`, then deploy. The site's address is written in `private.send_on_this_day()`, so change it there if you host the app elsewhere.

### Live updates

`lib/album/useLiveUpdates.ts` listens for database changes through Supabase Realtime and refreshes the open album. Row level security decides who hears about what.

### Several photos at once

Picked files fill the empty spots on the page, then new pages at the end of the chapter.

### Automatic dates

`lib/utils/takenDate.ts` reads the day a photo or video was taken from the file, before uploading strips it. Files without one, such as WhatsApp photos, use the date in their name. If there is none, the date stays empty. It can always be edited.

---

## Upload pipeline

```
User selects files
       │
       ▼
validateFile()          ← type check (JPEG/PNG/WebP/HEIC/MP4/MOV/WebM) + 50 MB cap
       │
       ▼
compressImage()         ← Canvas API: resize to max 1920px, re-encode as JPEG 82%
makeThumbnail()         ← Canvas API: resize to max 400px, re-encode as JPEG 75% (small lists only; pages show the original)
       │
       ▼
Insert memory row       ← Supabase browser client, gets back the memory UUID
       │
       ▼
POST /api/upload        ← FormData: file + albumId + memoryId + kind (original|thumb|cover)
       │
       ├── Auth check (server Supabase client)
       ├── Membership check (album must have current user as member_a or member_b)
       ├── sharp.rotate().jpeg()                   ← strips EXIF/GPS, auto-rotates
       └── service.storage.from(bucket).upload()   ← writes to private bucket
       │
       ▼
Update memory row       ← set media_url, thumb_url, tilt
       │
       ▼
onComplete callback     ← parent component updates local state, photo appears on page
```

Videos skip all of this. The browser uploads them as they are, straight to the `originals` bucket, because Vercel rejects request bodies over 4.5 MB. The storage policy checks album membership.

If an upload fails or is cancelled, its memory row is deleted so the slot stays free.

The cover photo is stored at `{album_id}/cover/original.jpg`.

---

## MCP & CLI tools

These tools are configured and ready to use. Amazon Q can use them to control your browser, manage files, deploy and interact with GitHub on your behalf.

| Tool | Version | Config location | What it enables |
|---|---|---|---|
| Playwright MCP | latest | `~/.aws/amazonq/mcp.json` | Open browser, navigate, click, fill forms, take screenshots |
| Filesystem MCP | latest | `~/.aws/amazonq/mcp.json` | Read and write project files directly |
| GitHub MCP | latest | `~/.aws/amazonq/mcp.json` | Create repos, push code, open PRs, manage issues |
| Supabase CLI | 2.113 | System PATH | Run migrations, link to project, manage DB |
| Vercel CLI | 58.4 | System PATH | Deploy, manage env vars, tail logs |

### Activating GitHub MCP

1. Go to [github.com/settings/tokens](https://github.com/settings/tokens) → Generate new token (classic)
2. Select scopes: `repo`, `read:org`, `workflow`
3. Copy the token
4. Open `C:\Users\lordr\.aws\amazonq\mcp.json`
5. Replace `<your_github_pat_here>` with your token
6. Restart the Amazon Q chat panel in your IDE

### Restarting MCP servers

MCP servers load when Amazon Q starts. After any change to `mcp.json`, close and reopen the Amazon Q chat panel in your IDE.

---

## Development commands

```bash
npm run dev      # Start dev server at http://localhost:3000 with hot reload
npm run build    # Production build — checks for TypeScript errors and build failures
npm run start    # Start the production server locally (run build first)
npm run lint     # ESLint via next lint
```

```bash
vercel --prod              # Deploy to production
vercel env pull .env.local # Pull env vars from Vercel to local
vercel logs                # Tail production logs
```

```bash
supabase login             # Authenticate Supabase CLI
supabase link              # Link CLI to your Supabase project
supabase db push           # Push local migrations to remote DB
supabase db reset          # Reset local DB (destructive)
```

---

## Estimated costs

| Scenario | Supabase | Vercel | Total |
|---|---|---|---|
| Photos only, 2 users, under 1 GB storage | Free tier | Free (Hobby) | **$0/mo** |
| Photos + occasional short videos, under 1 GB | Free tier | Free (Hobby) | **$0/mo** |
| Regular video uploads, 1–100 GB storage | Pro — $25/mo | Free (Hobby) | **~$25/mo** |
| Heavy video, 100+ GB storage | Pro + add-on storage | Free (Hobby) | **$25+/mo** |

The free tier covers most couples who primarily share photos. The moment you start uploading videos regularly, Supabase Pro at $25/mo is the only upgrade you will need. Vercel stays free — two users generate negligible traffic.
