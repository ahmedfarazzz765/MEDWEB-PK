// Pure helpers for ambassador points / performance rating.
export const DEFAULT_PERFORMANCE = { points: 0, rating: 0, showPoints: false, showRating: false }

// Mirrors the Firestore rule: points is a whole number >= 0, rating is 0..5.
export function normalizePerformance(input = {}) {
  const points = input.points === '' || input.points == null ? 0 : Number(input.points)
  const rating = input.rating === '' || input.rating == null ? 0 : Number(input.rating)
  if (!Number.isInteger(points) || points < 0 || points > 1000000000) throw new Error('Points must be a whole number of 0 or more.')
  if (!Number.isFinite(rating) || rating < 0 || rating > 5) throw new Error('Rating must be between 0 and 5.')
  return { points, rating: Math.round(rating * 10) / 10, showPoints: input.showPoints === true, showRating: input.showRating === true }
}

export function mergePerformance(profile, performance) {
  if (!profile) return profile
  const p = { ...DEFAULT_PERFORMANCE, ...performance }
  // `ranking` is the field name the admin list and older records use for the rating.
  return { ...profile, points: p.points, ranking: p.rating, rating: p.rating, showPoints: p.showPoints, showRating: p.showRating }
}
