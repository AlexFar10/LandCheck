/** Why the sign-in screen is shown. The Google callback sends all but `expired` as
 * ?signin=... (PRD 12.8). A new Google account needs no invite code, so there is no invite step
 * after Google (#177). */
export type SignInReason = 'failed' | 'cancelled' | 'expired' | 'email_taken'

export const SIGN_IN_MESSAGES: Record<SignInReason, string> = {
  failed: 'Sign-in did not complete. Try again.',
  cancelled: 'Sign-in was cancelled.',
  expired: 'Your session has ended. Sign in again.',
  email_taken:
    'This email already has a Land Check account with a password. Sign in with your email and password.',
}

export function isSignInReason(value: string | null): value is SignInReason {
  return value !== null && Object.hasOwn(SIGN_IN_MESSAGES, value)
}
