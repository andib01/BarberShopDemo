// Browser-side image resizing/compression so the site stays fast and the free
// storage plan is not filled with 8 MB phone photos.
// Returns a compressed File (WebP where supported, JPEG otherwise).

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Fotografiju nije moguće učitati.'))
    img.src = src
  })
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

export async function compressImage(file, { maxDimension = 1400, quality = 0.78 } = {}) {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('Molimo izaberite fotografiju (JPG, PNG ili WebP).')
  }

  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await loadImage(objectUrl)
    const longest = Math.max(img.naturalWidth, img.naturalHeight)
    const scale = longest > 0 ? Math.min(1, maxDimension / longest) : 1
    const width = Math.max(1, Math.round(img.naturalWidth * scale))
    const height = Math.max(1, Math.round(img.naturalHeight * scale))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, width, height)

    let blob = await canvasToBlob(canvas, 'image/webp', quality)
    let ext = 'webp'
    if (!blob || blob.type !== 'image/webp') {
      blob = await canvasToBlob(canvas, 'image/jpeg', quality)
      ext = 'jpg'
    }
    if (!blob) throw new Error('Fotografiju nije moguće obraditi.')

    const base = (file.name || 'fotografija').replace(/\.[^.]+$/, '').slice(0, 40)
    return new File([blob], `${base}.${ext}`, { type: blob.type })
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

export async function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('Fotografiju nije moguće učitati.'))
    reader.readAsDataURL(file)
  })
}
