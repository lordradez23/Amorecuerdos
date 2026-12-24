/** Filled by public/sw.js when photos are shared to the app */
const SHARED = 'shared-files'

/** Photos waiting to be added, if any. Each share is handed over once. */
export async function takeSharedFiles(): Promise<File[]> {
  if (!('caches' in window) || !(await caches.has(SHARED))) return []
  const cache = await caches.open(SHARED)
  const files = await Promise.all((await cache.keys()).map(async key => {
    const response = (await cache.match(key))!
    const name = decodeURIComponent(response.headers.get('X-File-Name') ?? 'photo')
    return new File([await response.blob()], name, { type: response.headers.get('Content-Type') ?? '' })
  }))
  await caches.delete(SHARED)
  return files
}
