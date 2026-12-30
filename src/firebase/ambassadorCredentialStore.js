import { doc, getDoc, runTransaction, setDoc, updateDoc, serverTimestamp, deleteField, onSnapshot } from 'firebase/firestore'
import { db } from './config'
import { ambassadorsService, settingsService, siteDataService } from './services'
import { displayAppointmentRole } from '../lib/ambassadorAppointments'
import { isCardIssued, isLetterIssued, canIssueAmbassadorDocuments } from '../lib/ambassadorDocuments'
import { makeAmbassadorCard } from '../lib/ambassadorCard'
import { getPerformance } from './ambassadorPerformance'

const publicRef = id => doc(db,'ambassadors',id)
const credentialRef = (id,kind) => doc(db,'ambassadorCredentials',id,'documents',kind)
// Firestore reserves document IDs matching __.*__. Use an ordinary ID for the shared template.
const SHARED_TEMPLATE_ROLE = 'shared-default-template'
const templateRef = role => doc(db,'ambassadorLetterTemplates',encodeURIComponent(role))
export async function getRoleLetterTemplate(role) {
  const s = await getDoc(templateRef(role))
  return s.exists() ? s.data().config : null
}
export function saveRoleLetterTemplate(role,config) {
  return setDoc(templateRef(role),{role,config,updatedAt:serverTimestamp()})
}
export async function getSharedLetterTemplate() {
  return await getRoleLetterTemplate(SHARED_TEMPLATE_ROLE) || (await settingsService.get())?.ambassadorLetter || null
}
export const saveSharedLetterTemplate = config => saveRoleLetterTemplate(SHARED_TEMPLATE_ROLE,config)
export async function migrateSharedLetterTemplate() {
  const siteRef=doc(db,'settings','site')
  const sharedRef=templateRef(SHARED_TEMPLATE_ROLE)
  await runTransaction(db,async tx=>{
    const [site,shared]=await Promise.all([tx.get(siteRef),tx.get(sharedRef)])
    const old=site.data()?.ambassadorLetter
    if(old&&!shared.exists())tx.set(sharedRef,{role:SHARED_TEMPLATE_ROLE,config:old,updatedAt:serverTimestamp()})
    if(old)tx.update(siteRef,{ambassadorLetter:deleteField(),updatedAt:serverTimestamp()})
  })
  // Remove the legacy global template from the previously published site cache too.
  const publicData=doc(db,'public','siteData')
  const snap=await getDoc(publicData)
  if(snap.exists()&&snap.data()?.site?.ambassadorLetter)await updateDoc(publicData,{'site.ambassadorLetter':deleteField(),updatedAt:Date.now()})
}
const letterFields = row => Object.fromEntries(['name','ambCode','university','appointmentRole','rank','role','degreeProgram','semester','city','status','points','appointmentDate'].filter(k=>row[k]!=null).map(k=>[k,row[k]]))
const date = () => new Date().toISOString()
export function listenCredential(id,kind,callback,onError) {
  return onSnapshot(credentialRef(id,kind),snap=>callback(snap.exists()?snap.data():null),onError)
}
export async function changeAmbassadorDocument(row,kind,issued) {
  const fresh=await ambassadorsService.getOne(row.id)
  if (!fresh || (!issued && !canIssueAmbassadorDocuments(fresh))) throw new Error('The ambassador must activate their login before a document can be issued.')
  const current=kind==='card'?isCardIssued(fresh):isLetterIssued(fresh)
  if (current!==issued) throw new Error('Document status changed. Refresh and retry.')
  const now=date()
  const code=fresh.ambCode || 'MW-AMB-'+row.id.replace(/-/g,'').slice(-12).toUpperCase()
  let payload=null
  if (!issued && kind==='card') {
    const cardImageUrl=await makeAmbassadorCard({fullName:fresh.name,universityName:fresh.university,photoDataUrl:fresh.imageUrl},displayAppointmentRole(fresh),row.id,code)
    payload={cardImageUrl,issuedAt:now}
  }
  if (!issued && kind==='letter') {
    const role=displayAppointmentRole(fresh)
    const config=await getRoleLetterTemplate(role)
    if (!config?.templateUrl || !config?.bodyText || !config?.bodyPos || !config?.datePos) throw new Error('Save a complete letter template for '+role+' in Ambassador Letter Settings first.')
    const performance=await getPerformance(row.id)
    payload={config,profile:{...letterFields({...fresh,points:performance?.points??0}),ambCode:code,appointmentRole:role,appointmentDate:now,letterIssued:true},issuedAt:now}
  }
  await runTransaction(db,async tx=>{
    const snap=await tx.get(publicRef(row.id))
    if(!snap.exists()) throw new Error('Ambassador not found.')
    const latest=snap.data()
    if((kind==='card'?isCardIssued(latest):isLetterIssued(latest))!==issued || (!issued&&!canIssueAmbassadorDocuments(latest)) || displayAppointmentRole(latest)!==displayAppointmentRole(fresh)) throw new Error('Ambassador changed. Refresh and retry.')
    const target=credentialRef(row.id,kind)
    if(issued) tx.delete(target)
    else tx.set(target,payload)
    if(kind==='card') tx.update(publicRef(row.id),{ambCode:code,cardIssued:!issued,cardPrivate:!issued,cardImageUrl:deleteField(),cardIssuedAt:issued?null:now,updatedAt:serverTimestamp()})
    else tx.update(publicRef(row.id),{letterIssued:!issued,letterPrivate:!issued,letterIssuedAt:issued?null:now,updatedAt:serverTimestamp()})
  })
}
// Move legacy data atomically, retaining old issued status and existing text.
// Remotely hosted legacy card files are copied into Firestore, not linked.
async function privateImage(url) {
  if(/^data:image\/(jpeg|png|webp);base64,/.test(url)) return url
  const res=await fetch(url)
  if(!res.ok) throw new Error('Legacy card image could not be retrieved.')
  const blob=await res.blob()
  if(!/^image\/(jpeg|png|webp)$/.test(blob.type)||blob.size>650000) throw new Error('Legacy card image needs admin review.')
  return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(blob)})
}
export async function migrateLegacyCredentials(row) {
  const card=!!row.cardImageUrl
  const letter=isLetterIssued(row)&&row.letterPrivate!==true
  if(!card&&!letter)return false
  const image=card&&isCardIssued(row)?await privateImage(row.cardImageUrl):null
  let letterPayload
  if(letter){
    const s=await settingsService.get()
    const config=s?.ambassadorLetter||await getSharedLetterTemplate()
    if(!config?.templateUrl||!config?.bodyText)throw new Error('Legacy letter template is missing.')
    letterPayload={config,profile:{...letterFields(row),letterIssued:true,appointmentDate:row.letterIssuedAt||row.appointmentDate||date()},issuedAt:row.letterIssuedAt||row.appointmentDate||date()}
  }
  await runTransaction(db,async tx=>{
    const p=await tx.get(publicRef(row.id));if(!p.exists())throw new Error('Ambassador disappeared.')
    const latest=p.data()
    if(card&&latest.cardImageUrl!==row.cardImageUrl)throw new Error('Card changed; retry migration.')
    if(letter&&(!latest.letterIssued||latest.letterPrivate))throw new Error('Letter changed; retry migration.')
    const changes={updatedAt:serverTimestamp()}
    if(card){
      if(image)tx.set(credentialRef(row.id,'card'),{cardImageUrl:image,issuedAt:row.cardIssuedAt||date()})
      Object.assign(changes,{cardImageUrl:deleteField(),cardIssued:!!image,cardPrivate:!!image})
    }
    if(letter){tx.set(credentialRef(row.id,'letter'),letterPayload);changes.letterPrivate=true}
    tx.update(publicRef(row.id),changes)
  })
  return true
}
export function updateOwnPhoto(id,imageUrl) {
  return updateDoc(publicRef(id),{imageUrl,updatedAt:serverTimestamp()})
}
