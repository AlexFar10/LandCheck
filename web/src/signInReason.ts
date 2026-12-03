/** Why the sign-in screen is shown. The callback sends the first three as ?signin=... */
export type SignInReason = 'not_allowed' | 'failed' | 'cancelled' | 'expired'

export const SIGN_IN_MESSAGES: Record<SignInReason, string> = {
  not_allowed:
    'This Google account is not allowed to use Land Check. Ask your team to add it, or sign in with another account.',
  failed: 'Sign-in did not complete. Try again.',
  cancelled: 'Sign-in was cancelled.',
  expired: 'Your session has ended. Sign in again.',
}

export function isSignInReason(value: string | null): value is SignInReason {
  return value !== null && Object.hasOwn(SIGN_IN_MESSAGES, value)
}
