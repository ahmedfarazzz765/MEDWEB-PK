// Client-side photo resize for the Ambassador Programme's leadership photo
// upload (docs/ambassador-spec.md, forms A/B/C). Firebase Storage needs the
// Blaze plan, which this project isn't on (Spark), so the photo is instead
// shrunk to a small JPEG and stored as a data URL directly on the
// application doc.
export function resizeImageToDataUrl(file, { maxDim = 512, quality = 0.8, maxBytes = 80 * 1024 } = {}) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read the selected file.'))
    reader.onload = () => {
      img.onerror = () => reject(new Error('That file doesn’t look like a valid image.'))
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
        const w = Math.max(1, Math.round(img.width * scale))
        const h = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, w, h)

        let q = quality
        let dataUrl = canvas.toDataURL('image/jpeg', q)
        // Step quality down if still over the target size, rather than
        // failing outright — a slightly softer photo beats rejecting the
        // upload for a few extra KB.
        while (dataUrl.length * 0.75 > maxBytes && q > 0.35) {
          q -= 0.1
          dataUrl = canvas.toDataURL('image/jpeg', q)
        }
        resolve(dataUrl)
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}
