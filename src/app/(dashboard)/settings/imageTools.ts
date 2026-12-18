// src/app/(dashboard)/settings/imageTools.ts
// Runs in the browser: makes a picture small BEFORE it is uploaded (fast, and always under 1 MB).

const LIMIT = 900_000

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))
}

/**
 * photo: a photograph. Saved as JPEG (white behind transparent parts), quality lowered until it fits.
 * logo : a logo. Saved as PNG so transparency is kept; WEBP only if PNG would be too big.
 */
export async function shrinkImage(file: File, maxSide: number, mode: 'photo' | 'logo'): Promise<File> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('This file is not a picture the browser can read.'))
      el.src = url
    })

    let scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight))
    for (let attempt = 0; attempt < 4; attempt++) {
      const w = Math.max(1, Math.round(img.naturalWidth * scale))
      const h = Math.max(1, Math.round(img.naturalHeight * scale))
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')!
      if (mode === 'photo') {
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, w, h)
      }
      ctx.drawImage(img, 0, 0, w, h)

      let blob: Blob | null = null
      if (mode === 'photo') {
        for (let q = 0.82; q >= 0.5; q -= 0.08) {
          blob = await toBlob(canvas, 'image/jpeg', q)
          if (blob && blob.size <= LIMIT) break
        }
      } else {
        blob = await toBlob(canvas, 'image/png')
        if (blob && blob.size > LIMIT) blob = await toBlob(canvas, 'image/webp', 0.85)
      }
      if (blob && blob.size <= LIMIT) {
        const ext = blob.type === 'image/jpeg' ? 'jpg' : blob.type === 'image/webp' ? 'webp' : 'png'
        return new File([blob], `picture.${ext}`, { type: blob.type })
      }
      scale *= 0.75 // still too big: make it smaller and try again
    }
    throw new Error('The picture is too large. Please choose a smaller one.')
  } finally {
    URL.revokeObjectURL(url)
  }
}
