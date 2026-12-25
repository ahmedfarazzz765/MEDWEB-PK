import logo from '../assets/medweb.webp'
const loadImage = src => new Promise((resolve, reject) => { const im = new Image(); if (/^https?:/.test(src)) im.crossOrigin = 'anonymous'; im.onload = () => resolve(im); im.onerror = reject; im.src = src })
export async function makeAmbassadorCard(app, rank, id, existingCode) {
  const canvas = document.createElement('canvas')
  canvas.width = 800; canvas.height = 480
  const c = canvas.getContext('2d')
  c.fillStyle = '#0A1B3D'; c.fillRect(0, 0, 800, 480)
  c.fillStyle = '#64AC37'; c.fillRect(0, 0, 800, 12)
  c.fillStyle = '#fff'; c.fillRect(25, 27, 750, 425)
  const brand = await loadImage(logo)
  c.drawImage(brand, 42, 40, 120, 120)
  c.fillStyle = '#0A1B3D'; c.font = 'bold 32px Arial'; c.fillText('MEDWEB', 180, 85)
  c.font = '18px Arial'; c.fillText('Connecting Medical Minds', 180, 113)
  c.font = 'bold 24px Arial'; c.fillText('AMBASSADOR ID CARD', 180, 150)
  if (app.photoDataUrl) {
    const im = await loadImage(app.photoDataUrl)
    c.save(); c.beginPath(); c.rect(45, 182, 150, 175); c.clip()
    const scale = Math.max(150 / im.width, 175 / im.height)
    c.drawImage(im, 45 + (150 - im.width * scale) / 2, 182 + (175 - im.height * scale) / 2, im.width * scale, im.height * scale); c.restore()
  }
  c.fillStyle = '#0A1B3D'; c.font = 'bold 29px Arial'; c.fillText(app.fullName || '', 215, 221, 525)
  c.fillStyle = '#3d7724'; c.font = 'bold 22px Arial'; c.fillText(rank, 215, 258, 525)
  c.fillStyle = '#45556b'; c.font = '19px Arial'; c.fillText(app.universityName || app.universityOther || '', 215, 294, 525)
  c.fillText(existingCode || 'MW-AMB-' + id.replace(/-/g, '').slice(-12).toUpperCase(), 215, 332)
  c.fillStyle = '#0A1B3D'; c.fillRect(25, 385, 750, 67); c.fillStyle = '#fff'; c.font = '18px Arial'
  c.fillText('medwebpk.com  •  Official Ambassador Programme', 48, 425)
  return canvas.toDataURL('image/jpeg', 0.8)
}
