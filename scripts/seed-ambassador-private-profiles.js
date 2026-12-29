// Additive migration: no existing private value or public document is overwritten.
// Runs with the existing deployment service account, never student permissions.
import admin from 'firebase-admin'
const raw=process.env.FIREBASE_SERVICE_ACCOUNT
if(!raw) throw new Error('Missing Firebase service account; refusing migration.')
const account=JSON.parse(raw)
admin.initializeApp({credential:admin.credential.cert(account)})
const db=admin.firestore()
const [profiles,drafts]=await Promise.all([db.collection('ambassadors').get(),db.collection('ambassadorDrafts').where('status','==','Active').get()])
const source=new Map()
for(const d of drafts.docs){
 const row=d.data()
 if(!row.profileId)continue
 if(source.has(row.profileId))throw new Error('Duplicate approved drafts; review before migration.')
 const app=(await db.collection('ambApplications').doc(d.id).get()).data()||{}
 source.set(row.profileId,{email:row.loginEmail||row.appointment?.details?.email||app.email,phone:row.contactPhone??row.appointment?.details?.whatsapp??app.whatsapp,cnic:row.contactCnic})
}
let seeded=0
for(const profile of profiles.docs){
 const record=profile.data(), old=source.get(profile.id)||{}
 const target=db.collection('ambassadorPrivateProfiles').doc(profile.id)
 const wrote=await db.runTransaction(async tx=>{
  const existing=(await tx.get(target)).data()||{}
  const fields={}
  for(const key of ['email','phone','cnic']){
   const value=old[key]??record[key]
   if(!(key in existing)&&value!=null&&String(value).trim())fields[key]=String(value)
  }
  if(!Object.keys(fields).length)return false
  tx.set(target,{...fields,updatedAt:admin.firestore.FieldValue.serverTimestamp()},{merge:true})
  return true
 })
 if(wrote)seeded++
}
console.log('Private contact backfill completed for '+seeded+' profiles; existing values preserved.')
await admin.app().delete()
