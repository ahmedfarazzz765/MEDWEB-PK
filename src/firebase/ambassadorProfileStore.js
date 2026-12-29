import { doc, getDoc, writeBatch, serverTimestamp, setDoc } from 'firebase/firestore'
import { db } from './config'

const contactRef = id => doc(db, 'ambassadorPrivateProfiles', id)
export async function getPrivateProfile(id) {
  const snapshot = await getDoc(contactRef(id))
  return snapshot.exists() ? snapshot.data() : null
}
export function setPrivateProfile(id, contact) {
  return setDoc(contactRef(id), {...contact, updatedAt:serverTimestamp()}, {merge:true})
}
export const EDITABLE_PROFILE_FIELDS = ['name','university','city','degreeProgram','semester']
export const SOCIAL_FIELDS = ['linkedin','instagram','facebook','whatsapp']
export function normalizeProfile(form, crop) {
  const data = Object.fromEntries(EDITABLE_PROFILE_FIELDS.map(key=>[key,String(form[key]||'').trim()]))
  if (!data.name || data.name.length>160 || EDITABLE_PROFILE_FIELDS.some(key=>data[key].length>160)) throw new Error('Enter a name and keep each profile field under 160 characters.')
  data.gender = String(form.gender||'').toLowerCase()
  if (!['','male','female'].includes(data.gender)) throw new Error('Choose a valid gender.')
  data.socialLinks = Object.fromEntries(SOCIAL_FIELDS.map(key=>{
    const text=String(form.socialLinks?.[key]||'').trim()
    if(text) { let url; try { url=new URL(text) } catch { throw new Error('Enter a full HTTPS link for '+key+'.') }
      if(url.protocol!=='https:' || url.username || url.password || text.length>500) throw new Error('Enter a valid HTTPS link for '+key+'.') }
    return [key,text]
  }))
  if(crop) data.imageUrl=crop
  const phone=String(form.phone||'').trim(), cnic=String(form.cnic||'').trim()
  if(phone&&!/^[+0-9 ()-]{7,30}$/.test(phone)) throw new Error('Enter a valid phone number.')
  if(cnic&&!/^(\d{13}|\d{5}-\d{7}-\d)$/.test(cnic)) throw new Error('Enter a valid 13-digit CNIC or leave blank.')
  return {data,contact:{phone,cnic}}
}
export async function saveOwnProfile(id, form, crop) {
  const {data,contact}=normalizeProfile(form,crop)
  const batch=writeBatch(db)
  batch.update(doc(db,'ambassadors',id),{...data,updatedAt:serverTimestamp()})
  batch.set(contactRef(id),{...contact,updatedAt:serverTimestamp()},{merge:true})
  await batch.commit()
}
