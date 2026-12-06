/** Why the sign-in screen is shown. The Google callback sends all but `expired` as
 * ?signin=... (PRD 12.8). `needs_invite` opens the invite-code step for a new Google account. */
export type SignInReason = 'failed' | 'cancelled' | 'expired' | 'email_taken' | 'needs_invite'

export const SIGN_IN_MESSAGES: Record<SignInReason, string> = {
  failed: 'Sign-in did not complete. Try again.',
  cancelled: 'Sign-in was cancelled.',
  expired: 'Your session has ended. Sign in again.',
  email_taken:
    'This email already has a Land Check account with a password. Sign in with your email and password.',
  needs_invite: 'Enter your invite code to finish creating your Land Check account with Google.',
}

export function isSignInReason(value: string | null): value is SignInReason {
  return value !== null && Object.hasOwn(SIGN_IN_MESSAGES, value)
}
