// Points and rating are private. `ambassadorPerformance` is the source of
// truth (admin + owner only). A value is copied to a public collection only
// while that ambassador's toggle is on, and the rules additionally require
// the global toggle before anyone can read it.
import { doc, collection, getDoc, onSnapshot, runTransaction, setDoc, writeBatch, serverTimestamp } from 'firebase/firestore'
import { db } from './config'
import { DEFAULT_PERFORMANCE, normalizePerformance } from '../lib/ambassadorPerformance'

const privateRef = id => doc(db, 'ambassadorPerformance', id)
const pointsRef = id => doc(db, 'ambassadorPublicPoints', id)
const ratingRef = id => doc(db, 'ambassadorPublicRating', id)
const configRef = () => doc(db, 'ambassadorPerformanceConfig', 'global')

function write(target, id, value) {
  target.set(privateRef(id), { ...value, updatedAt: serverTimestamp() })
  if (value.showPoints) target.set(pointsRef(id), { value: value.points })
  else target.delete(pointsRef(id))
  if (value.showRating) target.set(ratingRef(id), { value: value.rating })
  else target.delete(ratingRef(id))
}

export async function savePerformance(id, input) {
  const value = normalizePerformance(input)
  const batch = writeBatch(db)
  write(batch, id, value)
  await batch.commit()
  return value
}

export function addPerformancePoint(id) {
  return runTransaction(db, async tx => {
    const snap = await tx.get(privateRef(id))
    const current = { ...DEFAULT_PERFORMANCE, ...snap.data() }
    write(tx, id, normalizePerformance({ ...current, points: current.points + 1 }))
  })
}

export function deletePerformance(id) {
  const batch = writeBatch(db)
  batch.delete(privateRef(id)); batch.delete(pointsRef(id)); batch.delete(ratingRef(id))
  return batch.commit()
}

export async function getPerformance(id) {
  const snap = await getDoc(privateRef(id))
  return snap.exists() ? snap.data() : null
}
export const listenPerformance = (id, cb, onError) => onSnapshot(privateRef(id), s => cb(s.exists() ? s.data() : null), onError)
export const listenAllPerformance = (cb, onError) => onSnapshot(collection(db, 'ambassadorPerformance'),
  snap => cb(Object.fromEntries(snap.docs.map(d => [d.id, d.data()]))), onError)

// Public reads. A hidden value is refused by the rules, which reads as "not shown".
function listenPublic(target, cb) {
  return onSnapshot(target, s => cb(s.exists() ? s.data().value : null), () => cb(null))
}
export const listenPublicPoints = (id, cb) => listenPublic(pointsRef(id), cb)
export const listenPublicRating = (id, cb) => listenPublic(ratingRef(id), cb)

export const listenPerformanceConfig = (cb, onError) => onSnapshot(configRef(),
  s => cb({ showPoints: s.data()?.showPoints === true, showRating: s.data()?.showRating === true }), onError)
export const savePerformanceConfig = ({ showPoints, showRating }) =>
  setDoc(configRef(), { showPoints: showPoints === true, showRating: showRating === true })
