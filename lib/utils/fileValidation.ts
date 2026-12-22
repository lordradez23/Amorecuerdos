export const MAX_FILE_SIZE = 50 * 1024 * 1024 // 50 MB

export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
export const ACCEPTED_VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm']
export const ACCEPTED_TYPES = [...ACCEPTED_IMAGE_TYPES, ...ACCEPTED_VIDEO_TYPES]

export type FileValidationError =
  | { type: 'size'; fileName: string; sizeMB: number }
  | { type: 'format'; fileName: string; mimeType: string }

export function validateFile(file: File): FileValidationError | null {
  if (!ACCEPTED_TYPES.includes(file.type)) {
    return { type: 'format', fileName: file.name, mimeType: file.type }
  }
  if (file.size > MAX_FILE_SIZE) {
    return { type: 'size', fileName: file.name, sizeMB: Math.round(file.size / 1024 / 1024) }
  }
  return null
}

export function validationErrorMessage(err: FileValidationError): string {
  if (err.type === 'size') {
    return `"${err.fileName}" is ${err.sizeMB} MB — files must be under 50 MB.`
  }
  return `"${err.fileName}" is not a supported format. Use JPEG, PNG, WebP, HEIC, MP4, MOV or WebM.`
}
