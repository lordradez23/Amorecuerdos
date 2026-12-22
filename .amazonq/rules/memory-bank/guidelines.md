# Guidelines — Amorecuerdos ("Our Pages")

## Component Conventions

### 'use client' directive
Every interactive component starts with `'use client'` as the very first line — no blank line before it.
Server components have no directive at all.

```tsx
'use client'

import { useRouter } from 'next/navigation'
```

### Props interface pattern
Always define a local `Props` interface (not `ComponentNameProps`) directly above the component function:

```tsx
interface Props {
  open: boolean
  onClose: () => void
  title?: string
  children: React.ReactNode
  size?: 'sm' | 'md' | 'lg'
}

export default function Modal({ open, onClose, title, children, size = 'md' }: Props) {
```

### Default exports only
All components and pages use `export default function`. No named component exports.

### Async server components
Server components and route handlers are `async` functions. Auth check always comes first:

```tsx
export default async function AlbumPage({ params }: { params: Promise<{ albumId: string }> }) {
  const { albumId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/sign-in')
  // ...data fetching...
}
```

### Event handlers as inner functions
Event handlers are declared as `async function` inside the component body (not arrow functions assigned to const):

```tsx
async function handleSignOut() {
  const supabase = createClient()
  await supabase.auth.signOut()
  router.push('/sign-in')
  router.refresh()
}
```

---

## Supabase Patterns

### Always use typed clients
Both client factories are generic over `Database`:

```ts
// Browser (client components)
import { createClient } from '@/lib/supabase/client'
const supabase = createClient()  // returns SupabaseClient<Database>

// Server (server components, route handlers)
import { createClient } from '@/lib/supabase/server'
const supabase = await createClient()
```

### Auth check destructuring
```ts
const { data: { user } } = await supabase.auth.getUser()
```

### Nested select for relational data
Use Supabase's nested select syntax; sort/filter in JS after fetch:

```ts
const { data: chaptersRaw } = await supabase
  .from('chapters')
  .select(`
    id, title, position,
    pages (
      id, position, layout,
      memories ( id, slot, caption, ... )
    )
  `)
  .eq('album_id', albumId)
  .is('deleted_at', null)
  .order('position')
```

### Service role for storage writes
API routes that write to storage create a separate service client — never expose the service role key to the browser:

```ts
import { createClient as createServiceClient } from '@supabase/supabase-js'
const service = createServiceClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)
```

### Membership guard pattern
Always verify album membership before any data operation in API routes:

```ts
const { data: album } = await supabase
  .from('albums')
  .select('id')
  .eq('id', albumId)
  .or(`member_a.eq.${user.id},member_b.eq.${user.id}`)
  .single()

if (!album) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
```

---

## Styling Conventions

### Tailwind-only — no inline styles, no CSS modules
All styling is done with Tailwind utility classes. Custom design tokens from `tailwind.config.js` are used instead of raw hex values.

### Use semantic color tokens
```
text-ink          // primary text
text-ink/50       // muted text (opacity modifier)
bg-page           // page background
text-plum         // brand accent
border-fold/60    // dividers
bg-dark-surface   // dark mode background
```

### Typography classes
```
font-newsreader   // headings, titles
font-nunito       // body text, labels, UI
font-caveat       // captions, handwritten feel
```

### Reusable CSS class names (defined in globals.css)
The codebase uses custom utility classes applied via `className`:
- `btn-ghost` — ghost button style
- `input-field` — standard text input / textarea style

### Animation
Use the custom animation tokens, not arbitrary values:
- `animate-fade-in` — entrance animation (0.3s ease-out)
- `animate-page-turn` — page flip (0.5s ease-in-out)

### Modal overlay pattern
```tsx
<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/40 backdrop-blur-sm animate-fade-in">
```

---

## File & Media Handling

### Validation before upload
Always call `validateFile(file)` from `lib/utils/fileValidation.ts` before processing:

```ts
import { validateFile, validationErrorMessage } from '@/lib/utils/fileValidation'
const err = validateFile(file)
if (err) { setError(validationErrorMessage(err)); return }
```

### Client-side compression pipeline
Images are compressed client-side before upload; thumbnails are generated separately:

```ts
import { compressImage, makeThumbnail } from '@/lib/utils/imageCompression'
const compressed = await compressImage(file)       // 1920px max, 0.82 quality
const thumb = await makeThumbnail(file)            // 400px max, 0.75 quality
```

### Server-side EXIF stripping (sharp)
In `/api/upload`, images are always processed through sharp to strip EXIF/GPS:

```ts
uploadBuffer = await sharp(inputBuffer)
  .rotate()           // auto-rotate from EXIF orientation
  .withMetadata({})   // strips GPS/EXIF
  .jpeg({ quality: kind === 'thumb' ? 75 : 88, mozjpeg: true })
  .toBuffer()
```

### Storage path convention
```
originals/{albumId}/{memoryId}/original.{ext}
thumbs/{albumId}/{memoryId}/thumb.jpg
avatars/{userId}/avatar.jpg
```

### Signed URLs
Never use public storage URLs. Always fetch via `/api/signed-url` or pre-generate server-side:

```ts
const { data } = await supabase.storage.from('thumbs').createSignedUrl(path, 3600)
const url = data?.signedUrl ?? ''
```

---

## Route Handler Conventions

### Runtime and duration declarations
API routes that use sharp or heavy processing declare:

```ts
export const runtime = 'nodejs'
export const maxDuration = 30
```

### Response pattern
```ts
return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
return NextResponse.json({ path, bucket })
```

### Auth + membership check order
Every route handler follows: auth check → input validation → membership check → business logic.

---

## Soft Delete Pattern

Never hard-delete chapters, pages, or memories. Set `deleted_at`:

```ts
await supabase.from('memories').update({ deleted_at: new Date().toISOString() }).eq('id', id)
```

Filter deleted items on read:
```ts
.is('deleted_at', null)
```

The Bin modal surfaces items where `deleted_at IS NOT NULL` for recovery.

---

## Naming Conventions

| Thing | Convention | Example |
|---|---|---|
| Components | PascalCase | `MemoryModal.tsx` |
| Hooks | camelCase with `use` prefix | `useUploader.ts` |
| Utility functions | camelCase | `compressImage`, `validateFile` |
| DB columns | snake_case | `memory_date`, `deleted_at` |
| Storage paths | `{albumId}/{memoryId}/...` | kebab-style UUIDs |
| Route groups | parentheses | `(app)`, `(auth)` |
| Dynamic segments | brackets | `[albumId]`, `[token]` |

## Config File Style
Config files (`next.config.js`, `tailwind.config.js`, `postcss.config.js`) use `module.exports = {}` (CommonJS), not ESM. JSDoc type annotations are added where helpful: `/** @type {import('next').NextConfig} */`.
