/**
 * The day a photo or video was taken, as YYYY-MM-DD, or null if the file
 * doesn't say. Uploading strips this information, so read it beforehand.
 */
export async function takenDate(file: File): Promise<string | null> {
  try {
    const found = file.type.startsWith('image/')
      ? exifDate(new Uint8Array(await file.arrayBuffer()))
      : await videoDate(file)
    if (found) return found
  } catch {
    // Damaged or unusual file: its name may still help
  }
  return nameDate(file.name)
}

// ---- Photos ----

/**
 * Exif data is a small TIFF file inside the photo. Finding it by its first
 * bytes works for JPEG, HEIC, PNG and WebP alike.
 */
function exifDate(bytes: Uint8Array): string | null {
  const view = new DataView(bytes.buffer)
  for (let i = 0; i + 8 <= bytes.length; i++) {
    const little = bytes[i] === 0x49 && bytes[i + 1] === 0x49 && bytes[i + 2] === 0x2a && bytes[i + 3] === 0
    const big = bytes[i] === 0x4d && bytes[i + 1] === 0x4d && bytes[i + 2] === 0 && bytes[i + 3] === 0x2a
    if (!little && !big) continue
    try {
      const date = tiffDate(view, i, little)
      if (date) return date
    } catch {
      // The same bytes can turn up in the picture itself
    }
  }
  return null
}

const EXIF_BLOCK = 0x8769
const DATE_TAKEN = 0x9003
const DATE_DIGITISED = 0x9004

function tiffDate(view: DataView, start: number, little: boolean): string | null {
  const block = readTags(view, start, view.getUint32(start + 4, little), little).get(EXIF_BLOCK)
  if (block === undefined) return null
  const tags = readTags(view, start, block, little)
  for (const tag of [DATE_TAKEN, DATE_DIGITISED]) {
    const offset = tags.get(tag)
    if (offset === undefined) continue
    // "2024:05:12 18:30:00", in the local time of the place it was taken
    let text = ''
    for (let i = 0; i < 10; i++) text += String.fromCharCode(view.getUint8(start + offset + i))
    const match = text.match(/^(\d{4}):(\d{2}):(\d{2})$/)
    const date = match && checked(match[1], match[2], match[3])
    if (date) return date
  }
  return null
}

function readTags(view: DataView, start: number, offset: number, little: boolean) {
  const tags = new Map<number, number>()
  const count = view.getUint16(start + offset, little)
  for (let i = 0; i < count; i++) {
    const entry = start + offset + 2 + i * 12
    tags.set(view.getUint16(entry, little), view.getUint32(entry + 8, little))
  }
  return tags
}

// ---- Videos (MP4 and MOV) ----

/** Reads only the headers, as the video itself can be large */
async function videoDate(file: File): Promise<string | null> {
  const movie = await findBox(file, 0, file.size, 'moov')
  const header = movie && await findBox(file, movie.start, movie.end, 'mvhd')
  if (!header) return null

  const view = new DataView(await file.slice(header.start, header.start + 12).arrayBuffer())
  const seconds = view.getUint8(0) === 1 ? Number(view.getBigUint64(4)) : view.getUint32(4)
  if (seconds === 0) return null
  // Counted from 1904, in UTC
  const taken = new Date(seconds * 1000 + Date.UTC(1904, 0, 1))
  return checked(taken.getFullYear(), taken.getMonth() + 1, taken.getDate())
}

async function findBox(file: File, from: number, to: number, name: string) {
  for (let at = from; at + 8 <= to;) {
    const view = new DataView(await file.slice(at, at + 16).arrayBuffer())
    let size = view.getUint32(0)
    let header = 8
    if (size === 1) { size = Number(view.getBigUint64(8)); header = 16 }
    if (size === 0) size = to - at // runs to the end
    if (size < header) return null
    const type = String.fromCharCode(...[4, 5, 6, 7].map(i => view.getUint8(i)))
    if (type === name) return { start: at + header, end: at + size }
    at += size
  }
  return null
}

// ---- File names ----

/** IMG-20240512-WA0003.jpg, PXL_20240512_183000.jpg, Screenshot 2024-05-12.png */
function nameDate(name: string): string | null {
  const match = name.match(/(?:^|\D)(\d{4})([-_.]?)(\d{2})\2(\d{2})(?=\d{6}(?:\D|$)|\D|$)/)
  return match && checked(match[1], match[3], match[4])
}

/** Refuses impossible dates, and those of a camera whose clock was never set */
function checked(year: string | number, month: string | number, day: string | number): string | null {
  const [y, m, d] = [Number(year), Number(month), Number(day)]
  const date = new Date(Date.UTC(y, m - 1, d))
  const real = date.getUTCMonth() === m - 1 && date.getUTCDate() === d
  const tomorrow = Date.now() + 24 * 60 * 60 * 1000
  return real && y >= 1990 && date.getTime() <= tomorrow ? date.toISOString().slice(0, 10) : null
}
