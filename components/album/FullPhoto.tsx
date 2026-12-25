'use client'

import { useEffect, useState } from 'react'
import { fullUrl } from '@/lib/album/fullPhoto'

/** Shows a photo only once it is sharp, never a blurry version first */
export default function FullPhoto({ path, bucket, thumbUrl, alt, className, onFailed }: {
  path: string
  /** Where the photo is kept, if not with the album's */
  bucket?: string
  /** Only used if the full photo can't be loaded */
  thumbUrl?: string | null
  alt: string
  className: string
  onFailed?: () => void
}) {
  const [url, setUrl] = useState<string | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')

  function fail() {
    setState('failed')
    onFailed?.()
  }

  useEffect(() => {
    let current = true
    setState('loading')
    fullUrl(path, bucket).then(link => { if (current) setUrl(link) }, () => { if (current) fail() })
    return () => { current = false }
  }, [path])

  if (state === 'failed') return thumbUrl ? <img src={thumbUrl} alt={alt} className={className} /> : null
  return (
    <>
      {state === 'loading' && (
        <span aria-hidden="true" className="absolute inset-0 m-auto w-6 h-6 rounded-full border-2 border-current border-t-transparent opacity-40 animate-spin" />
      )}
      {url && (
        <img
          src={url}
          alt={alt}
          onLoad={() => setState('ready')}
          onError={fail}
          className={`${className} transition-opacity duration-200 ${state === 'ready' ? 'opacity-100' : 'opacity-0'}`}
        />
      )}
    </>
  )
}
