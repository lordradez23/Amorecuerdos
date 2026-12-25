// Links last an hour. Reusing one lets the browser reuse the photo it already
// downloaded, so a photo seen on a page opens full screen at once.
const FRESH_MS = 45 * 60 * 1000
const links = new Map<string, { madeAt: number; url: Promise<string> }>()

/** A link to a full-size photo or video */
export function fullUrl(path: string, bucket = 'originals'): Promise<string> {
  const known = links.get(path)
  if (known && Date.now() - known.madeAt < FRESH_MS) return known.url
  const url = fetch(`/api/signed-url?bucket=${bucket}&path=${encodeURIComponent(path)}`)
    .then(res => (res.ok ? res.json() : Promise.reject(new Error('No link'))))
    .then(body => body.url as string)
  url.catch(() => links.delete(path)) // so the next visit tries again
  links.set(path, { madeAt: Date.now(), url })
  return url
}

/** Downloads a photo that is about to be looked at */
export function preloadPhoto(path: string) {
  fullUrl(path).then(url => { new Image().src = url }, () => {})
}
