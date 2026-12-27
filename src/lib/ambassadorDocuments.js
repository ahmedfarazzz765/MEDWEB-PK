// Explicit false always wins. Preserve legacy cards that were already published.
export const isCardIssued = profile => Boolean((profile?.cardImageUrl || profile?.cardPrivate === true) && profile.cardIssued !== false)
export const isLetterIssued = profile => profile?.letterIssued === true

// New credentials are a separate admin decision after account activation.
export const canIssueAmbassadorDocuments = profile => Boolean(profile?.status === 'Active' && profile?.hasLogin === true && profile?.authUid)

// Initial state for every approved/manual public profile. No credentials yet.
export const newAmbassadorIssuanceState = () => ({
  hasLogin: false, cardIssued: false, letterIssued: false, cardImageUrl: '',
})
