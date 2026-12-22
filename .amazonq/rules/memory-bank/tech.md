# Tech — Amorecuerdos ("Our Pages")

## Core Stack
| Layer | Technology | Version |
|---|---|---|
| Framework | Next.js (App Router) | ^15.1.0 |
| Language | TypeScript | ^5.7.2 |
| UI | React | ^19.0.0 |
| Styling | Tailwind CSS | ^3.4.17 |
| Backend / DB / Auth | Supabase | — |
| Supabase client | @supabase/ssr + @supabase/supabase-js | ^0.5.2 / ^2.45.4 |
| Image processing | sharp (server-side) | ^0.33.5 |
| Archive/export | JSZip | ^3.10.1 |
| ID generation | nanoid | ^5.0.7 |

## TypeScript Config
- `strict: true`, `target: ES2017`, `moduleResolution: bundler`
- Path alias: `@/*` → project root
- JSX: `preserve` (handled by Next.js)

## Tailwind Design Tokens
Custom colors (use these, not raw hex):
- `page` (#F5F4F7) — background
- `ink` (#2D2938) — primary text
- `plum` (#6B4A64) — brand accent
- `blush` (#E8CBD2) — soft pink accent
- `sage` (#A8B7A5) — green accent
- `fold` (#D6D3DC) — dividers / borders
- `dark-surface` / `dark-card` — dark mode surfaces

Custom fonts (loaded from `public/fonts/`):
- `font-newsreader` — serif headings
- `font-nunito` — sans-serif body
- `font-caveat` — handwritten / captions

Custom shadows: `shadow-print` (photo card), `shadow-fold` (page spine)
Custom animations: `animate-page-turn`, `animate-fade-in`
Dark mode: `class` strategy

## Next.js Config Notes
- `sharp` listed as `serverComponentsExternalPackages` (native binary, must not be bundled)
- `images.remotePatterns`: only `*.supabase.co/storage/v1/object/sign/**` allowed (signed URLs only)
- API body size limit: 55 MB (50 MB file cap + overhead)

## Environment Variables
```
NEXT_PUBLIC_SUPABASE_URL=        # Supabase project URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=   # Public anon key
SUPABASE_SERVICE_ROLE_KEY=       # Secret — server/API routes only, never exposed to client
NEXT_PUBLIC_APP_URL=             # e.g. http://localhost:3000
```

## Development Commands
```bash
npm install       # Install dependencies
npm run dev       # Start dev server (http://localhost:3000)
npm run build     # Production build
npm run start     # Start production server
npm run lint      # ESLint via next lint
```

## Database
- PostgreSQL via Supabase
- Migrations in `supabase/migrations/` — run manually in Supabase SQL Editor
- RLS enabled on all tables; `is_album_member(album_id uuid)` security-definer helper function
- Custom enums: `request_status`, `page_layout`, `media_type`

## Storage
- Three private buckets: `originals`, `thumbs`, `avatars`
- All access via signed URLs (1-hour expiry); no public bucket URLs
- Upload path: `{albumId}/{memoryId}/{kind}.{ext}`
- Server-side writes use service role client to bypass RLS
