import { collection, doc, getDoc, getDocs, query, where, setDoc, runTransaction, serverTimestamp } from 'firebase/firestore'
import { sha256Hex } from '../lib/ambCrypto'
import { auth, db } from './config'
const collaborators = collection(db, 'courseCollaborators')
const invites = collection(db, 'courseCollaboratorInvites')
const credits = collection(db, 'courseReferralCredits')
const rows = async q => (await getDocs(q)).docs.map(d => ({ id: d.id, ...d.data() }))
export const referralPartners = {
  list: () => rows(collaborators),
  own: async uid => (await rows(query(collaborators, where('authUid', '==', uid))))[0] || null,
  credits: uid => rows(query(credits, where('ownerUid', '==', uid))),
  courseCredits: courseId => rows(query(credits, where('courseId', '==', courseId))),
  create: async (name, email) => {
    email = email.trim().toLowerCase()
    if (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid name and email.')
    // One deterministic identity per email, protected by an atomic read.
    const id = crypto.randomUUID()
    const token = crypto.randomUUID().replace(/-/g, '')
    const emailKey = doc(db, 'courseCollaboratorEmails', await sha256Hex(email))
    await runTransaction(db, async tx => {
      if ((await tx.get(emailKey)).exists()) throw new Error('This collaborator already exists.')
      tx.set(emailKey, { id })
      tx.set(doc(collaborators, id), { name: name.trim(), email, status: 'Active', authUid: '', inviteToken: token, createdAt: serverTimestamp() })
      tx.set(doc(invites, token), { collaboratorId: id, email, name: name.trim(), claimed: false, createdAt: serverTimestamp() })
    })
    return token
  },
  invite: async token => { const s = await getDoc(doc(invites, token)); return s.exists() ? s.data() : null },
  claim: async (token, invite) => {
    const user = auth.currentUser
    if (!user || user.email.toLowerCase() !== invite.email) throw new Error('Sign in with the invited email address.')
    // No private collaborator document read is allowed before linking.
    await runTransaction(db, async tx => {
      const ref = doc(invites, token)
      const s = await tx.get(ref)
      if (!s.exists() || s.data().claimed || s.data().collaboratorId !== invite.collaboratorId) throw new Error('Invite is no longer valid.')
      tx.update(doc(collaborators, invite.collaboratorId), { authUid: user.uid })
      tx.update(ref, { claimed: true, claimedBy: user.uid })
    })
  },
}
