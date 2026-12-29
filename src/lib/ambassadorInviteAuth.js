// Account creation and existing-account sign-in are intentionally separate.
// A password chosen on the invitation screen is not necessarily an existing password.
export async function authenticateInviteAccount({ mode, email, password, createAccount, signIn }) {
  if (mode === 'existing') {
    await signIn(email, password)
    return 'authenticated'
  }
  try {
    await createAccount(email, password)
    return 'authenticated'
  } catch (error) {
    if (error.code === 'auth/email-already-in-use') return 'existing'
    throw error
  }
}

export function inviteAuthError(error, mode, authenticated = false) {
  if (authenticated) return 'Your account was authenticated, but the invitation could not be linked. Retry with your existing password, or contact MEDWEB if this continues.'
  switch (error?.code) {
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return mode === 'existing'
        ? 'That password did not match your existing account. Use Forgot password below to reset it.'
        : 'Could not create the account. If you already have one, use the existing account option below.'
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements':
      return 'Please choose a stronger password that meets the account requirements.'
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a little before trying again or requesting a password reset.'
    case 'auth/network-request-failed':
      return 'Network error. Check your internet connection and try again.'
    case 'auth/user-disabled':
      return 'This account is disabled. Contact MEDWEB support.'
    default:
      return 'Account setup could not be completed. Please try again or contact MEDWEB support.'
  }
}
