import { LogInIcon } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { LogoMark } from '@/components/LogoMark'
import { SIGN_IN_URL } from './api'
import { DISCLAIMER } from './copy'
import { SIGN_IN_MESSAGES, type SignInReason } from './signInReason'

/** Screen 4 (PRD 10.2), only with sign-in on. Nothing from the dataset is loaded before it. */
export function SignIn({ reason }: { reason: SignInReason | null }) {
  return (
    <main className="flex min-h-full items-center justify-center p-4">
      <div className="flex w-full max-w-[400px] flex-col gap-5 rounded-xl border bg-background p-6 shadow-sm">
        <div className="flex items-center gap-2.5">
          <LogoMark />
          <div className="flex flex-col">
            <h1 className="text-[17px] leading-6 font-semibold">Land Check</h1>
            <p className="text-xs leading-4 text-muted-foreground">
              Pilot: Pechea, Galați County. Screening only.
            </p>
          </div>
        </div>

        {reason && (
          <Alert
            variant={reason === 'not_allowed' || reason === 'failed' ? 'destructive' : 'default'}
            role="alert"
            className="text-[13px]"
          >
            {SIGN_IN_MESSAGES[reason]}
          </Alert>
        )}

        <p className="text-[13.5px] leading-5">
          Sign in with the Google account your team added to Land Check.
        </p>
        <Button asChild className="h-9 w-full no-underline hover:no-underline">
          <a href={SIGN_IN_URL}>
            <LogInIcon aria-hidden="true" />
            Sign in with Google
          </a>
        </Button>
        <p className="border-t pt-4 text-xs leading-[18px] text-ink-2">{DISCLAIMER}</p>
      </div>
    </main>
  )
}
