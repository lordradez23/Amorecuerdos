/**
 * Client-side image compression using Canvas API.
 * Videos are passed through unchanged (compressed server-side is out of scope).
 * Strips EXIF by re-drawing through canvas (canvas export has no EXIF).
 */
export async function compressImage(file: File, maxDimension = 1920, quality = 0.82): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)

    img.onload = () => {
      URL.revokeObjectURL(url)

      let { width, height } = img
      if (width > maxDimension || height > maxDimension) {
        if (width > height) {
          height = Math.round((height / width) * maxDimension)
          width = maxDimension
        } else {
          width = Math.round((width / height) * maxDimension)
          height = maxDimension
        }
      }

      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, 0, 0, width, height)

      canvas.toBlob(
        blob => {
          if (!blob) { reject(new Error('Canvas compression failed')); return }
          resolve(blob)
        },
        'image/jpeg',
        quality
      )
    }

    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image load failed')) }
    img.src = url
  })
}

/**
 * Thumbnail: 400px max, quality 0.75
 */
export async function makeThumbnail(file: File): Promise<Blob> {
  return compressImage(file, 400, 0.75)
}

/**
 * A still from near the start of a video, used as its thumbnail. Bigger than a
 * photo's, because pages show it too.
 * Null when the browser can't decode it (e.g. iPhone HEVC in some browsers).
 */
export async function makeVideoThumbnail(file: File): Promise<Blob | null> {
  const url = URL.createObjectURL(file)
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Timed out')), 8000)
      video.onloadeddata = () => { video.currentTime = Math.min(0.5, (video.duration || 0) / 2) }
      video.onseeked = () => { clearTimeout(timeout); resolve() }
      video.onerror = () => { clearTimeout(timeout); reject(new Error('Cannot decode')) }
      video.src = url
    })
    const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(video.videoWidth * scale)
    canvas.height = Math.round(video.videoHeight * scale)
    canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height)
    return await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.75))
  } catch {
    return null
  } finally {
    video.removeAttribute('src')
    URL.revokeObjectURL(url)
  }
}
