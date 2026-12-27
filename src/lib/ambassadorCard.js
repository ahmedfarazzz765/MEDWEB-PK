import logo from '../assets/medweb.webp'
const loadImage = src => new Promise((resolve,reject) => { const im = new Image(); if (/^https?:/.test(src)) im.crossOrigin = 'anonymous'; im.onload = () => resolve(im); im.onerror = reject; im.src = src })
function fit(c,text,x,y,max,size,color,weight='normal') {
  c.fillStyle=color; c.font=weight+' '+size+'px Arial'
  while(c.measureText(text).width>max && size>15) c.font=weight+' '+(--size)+'px Arial'
  c.fillText(text,x,y,max)
}
export async function makeAmbassadorCard(app, rank, id, existingCode) {
  const canvas=document.createElement('canvas'); canvas.width=1000; canvas.height=600
  const c=canvas.getContext('2d')
  c.fillStyle='#f7fafc'; c.fillRect(0,0,1000,600)
  const gradient=c.createLinearGradient(0,0,1000,0); gradient.addColorStop(0,'#0A1B3D');gradient.addColorStop(1,'#1655a0')
  c.fillStyle=gradient;c.fillRect(0,0,1000,160)
  c.fillStyle='#64AC37'; c.beginPath(); c.moveTo(810,0);c.lineTo(1000,0);c.lineTo(1000,160);c.lineTo(920,160);c.closePath();c.fill()
  c.fillStyle='#fff';c.beginPath();c.roundRect(36,24,112,112,16);c.fill()
  const brand=await loadImage(logo);const bscale=Math.min(100/brand.width,100/brand.height);c.drawImage(brand,92-brand.width*bscale/2,80-brand.height*bscale/2,brand.width*bscale,brand.height*bscale)
  fit(c,'MEDWEB',170,76,550,44,'#fff','bold')
  fit(c,'Connecting Medical Minds',172,111,550,22,'#dbe9ff')
  c.fillStyle='#64AC37';c.fillRect(0,160,1000,7)
  c.fillStyle='#c9a94e';c.fillRect(290,197,3,300)
  c.fillStyle='#e8eff7';c.beginPath();c.roundRect(44,197,228,300,14);c.fill()
  if(app.photoDataUrl) {
    const im=await loadImage(app.photoDataUrl)
    c.save();c.beginPath();c.roundRect(44,197,228,300,14);c.clip()
    const scale=Math.max(228/im.width,300/im.height)
    c.drawImage(im,44+(228-im.width*scale)/2,197+(300-im.height*scale)*.25,im.width*scale,im.height*scale);c.restore()
  }
  fit(c,'AMBASSADOR IDENTIFICATION',310,225,640,21,'#397B35','bold')
  fit(c,app.fullName||'',310,282,640,43,'#0A1B3D','bold')
  c.fillStyle='#397B26'; c.beginPath();c.roundRect(310,298,Math.min(640, Math.max(140,(rank||'').length*16+30)),42,10);c.fill()
  fit(c,rank||'',324,328,Math.min(612,Math.max(112,(rank||'').length*16+2)),27,'#fff','bold')
  fit(c,'UNIVERSITY',310,377,640,15,'#64748b','bold')
  fit(c,app.universityName||app.universityOther||'',310,409,640,25,'#0A1B3D')
  fit(c,'AMBASSADOR ID',310,453,640,15,'#64748b','bold')
  fit(c,existingCode||'MW-AMB-'+id.replace(/-/g,'').slice(-12).toUpperCase(),310,485,640,25,'#0A1B3D','bold')
  c.fillStyle='#0A1B3D';c.fillRect(0,530,1000,70)
  c.fillStyle='#64AC37';c.beginPath();c.moveTo(955,530);c.lineTo(1000,530);c.lineTo(1000,600);c.lineTo(900,600);c.closePath();c.fill()
  fit(c,'Official Ambassador Programme',44,573,600,22,'#fff','bold')
  fit(c,'medwebpk.com',740,573,150,20,'#b7e397','bold')
  return canvas.toDataURL('image/jpeg',0.82)
}

