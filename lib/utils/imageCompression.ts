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
