import type { LogData } from './domain'
import type { JournalStore } from './storage'

const maxPhotoSize = 3 * 1024 * 1024
const maxFileSize = 20 * 1024 * 1024

export async function preparePhoto(file: File): Promise<Blob> {
  if (file.size > maxFileSize || !/^image\/(jpeg|png|webp|avif|heic|heif)$/.test(file.type)) {
    throw new Error('Unsupported image')
  }
  const url = URL.createObjectURL(file)
  try {
    // Re-encode rather than upload original EXIF (which may include GPS).
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    const ratio = Math.min(1, 1800 / Math.max(image.naturalWidth, image.naturalHeight))
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio))
    const context = canvas.getContext('2d', { alpha: false })
    if (!context) throw new Error('Unsupported canvas')
    context.fillStyle = 'white'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    for (const quality of [0.86, 0.66]) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
      if (blob && blob.size > 0 && blob.size <= maxPhotoSize) return blob
    }
    throw new Error('Image too large')
  } finally {
    URL.revokeObjectURL(url)
  }
}

async function dataURL(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error)
    reader.onload = () => resolve(String(reader.result))
    reader.readAsDataURL(blob)
  })
}

export async function exportFile(data: LogData, store: JournalStore, today: string) {
  // Use independent blobs to avoid keeping every image on the JS heap.
  const parts: BlobPart[] = [
    '{"schema":"hadaq/1","timeZone":"Asia/Kuwait","trips":',
    JSON.stringify(data.trips),
    ',"catches":',
    JSON.stringify(data.catches),
    ',"photos":{',
  ]
  let first = true
  for (const { photo } of data.catches) {
    if (!photo) continue
    const url = await dataURL(await store.photo(photo))
    parts.push(new Blob([first ? '' : ',', JSON.stringify(photo), ':', JSON.stringify(url)]))
    first = false
  }
  parts.push('}}')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob(parts, { type: 'application/json' }))
  link.download = 'hadaq-' + today.slice(0, 10) + '.json'
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}
