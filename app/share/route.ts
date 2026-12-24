import { NextRequest, NextResponse } from 'next/server'

/**
 * Photos shared from the gallery are caught on the phone by public/sw.js. This
 * only answers if that isn't running, so the person still lands in their album.
 */
function toAlbum(req: NextRequest) {
  return NextResponse.redirect(new URL('/', req.url), 303)
}

export { toAlbum as GET, toAlbum as POST }
