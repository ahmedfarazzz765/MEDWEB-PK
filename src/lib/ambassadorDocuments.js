// Explicit false always wins. Preserve legacy cards that were already published.
export const isCardIssued = profile => Boolean(profile?.cardImageUrl && profile.cardIssued !== false)
export const isLetterIssued = profile => profile?.letterIssued === true
