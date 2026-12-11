import { useEffect, useState, type ComponentProps, type FormEvent } from 'react'
import { LogInIcon } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { LogoMark } from '@/components/LogoMark'
import {
  ApiError,
  completeGoogleSignIn,
  getAuthConfig,
  GOOGLE_SIGN_IN_URL,
  signIn,
  signUp,
  type Account,
} from './api'
import { DISCLAIMER } from './copy'
import { SIGN_IN_MESSAGES, type SignInReason } from './signInReason'
import { rememberViewForSignIn } from './viewLink'

type Mode = 'sign_in' | 'create' | 'google_invite'

interface SignInProps {
  reason: SignInReason | null
  onSignedIn: (account: Account) => void
}

/** Screen 4 (PRD 10.2), only with sign-in on. Nothing from the dataset is loaded before it. */
export function SignIn({ reason, onSignedIn }: SignInProps) {
  const [mode, setMode] = useState<Mode>(reason === 'needs_invite' ? 'google_invite' : 'sign_in')
  const [notice, setNotice] = useState<SignInReason | null>(reason)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [google, setGoogle] = useState(false)

  useEffect(() => {
    let cancelled = false
    getAuthConfig()
      .then((config) => {
        if (!cancelled) setGoogle(config.google)
      })
      // Without the answer, only password sign-in is offered.
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  const switchTo = (next: Mode) => {
    setMode(next)
    setError(null)
    setNotice(null)
  }

  const submit = (action: (form: FormData) => Promise<Account>) => (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError(null)
    setNotice(null)
    action(form)
      .then(onSignedIn)
      .catch((err: unknown) => {
        setError(err instanceof ApiError ? err.message : SIGN_IN_MESSAGES.failed)
        setBusy(false)
      })
  }

  const text = (form: FormData, name: string) => String(form.get(name) ?? '')

  return (
    <main className="flex min-h-full items-center justify-center p-4">
      <div className="enter flex w-full max-w-[400px] flex-col gap-5 rounded-xl border bg-background p-6 shadow-sm">
        <div className="flex items-center gap-2.5">
          <LogoMark />
          <div className="flex flex-col">
            <h1 className="text-[17px] leading-6 font-semibold">Land Check</h1>
            <p className="text-xs leading-4 text-muted-foreground">
              Pilot: Pechea, Galați County. Screening only.
            </p>
          </div>
        </div>

        {notice && (
          <Alert
            variant={notice === 'failed' || notice === 'email_taken' ? 'destructive' : 'default'}
            role={notice === 'needs_invite' ? 'status' : 'alert'}
            className="text-[13px]"
          >
            {SIGN_IN_MESSAGES[notice]}
          </Alert>
        )}
        {error && (
          <Alert variant="destructive" role="alert" className="text-[13px]">
            {error}
          </Alert>
        )}

        {mode === 'google_invite' ? (
          <form
            aria-label="Finish with Google"
            className="flex flex-col gap-4"
            onSubmit={submit((form) => completeGoogleSignIn(text(form, 'invite_code')))}
          >
            <InviteField id="google-invite" />
            <Button type="submit" className="h-9 w-full" disabled={busy}>
              Finish with Google
            </Button>
            <Button type="button" variant="link" className="self-center" onClick={() => switchTo('sign_in')}>
              Back to sign-in
            </Button>
          </form>
        ) : (
          <Tabs value={mode} onValueChange={(value) => switchTo(value as Mode)}>
            <TabsList aria-label="Sign in or create an account">
              <TabsTrigger value="sign_in">Sign in</TabsTrigger>
              <TabsTrigger value="create">Create account</TabsTrigger>
            </TabsList>

            <TabsContent value="sign_in">
              <form
                aria-label="Sign in"
                className="flex flex-col gap-4"
                onSubmit={submit((form) => signIn(text(form, 'email'), text(form, 'password')))}
              >
                <Field id="sign-in-email" name="email" label="Email" type="email" autoComplete="email" required />
                <Field
                  id="sign-in-password"
                  name="password"
                  label="Password"
                  type="password"
                  autoComplete="current-password"
                  required
                />
                <Button type="submit" className="h-9 w-full" disabled={busy}>
                  Sign in
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="create">
              <form
                aria-label="Create account"
                className="flex flex-col gap-4"
                onSubmit={submit((form) =>
                  signUp({
                    name: text(form, 'name'),
                    email: text(form, 'email'),
                    password: text(form, 'password'),
                    invite_code: text(form, 'invite_code'),
                  }),
                )}
              >
                <Field id="create-name" name="name" label="Name" autoComplete="name" maxLength={100} required />
                <Field id="create-email" name="email" label="Email" type="email" autoComplete="email" required />
                <Field
                  id="create-password"
                  name="password"
                  label="Password"
                  type="password"
                  autoComplete="new-password"
                  minLength={10}
                  hint="At least 10 characters. Stored only as a salted hash."
                  required
                />
                <InviteField id="create-invite" />
                <Button type="submit" className="h-9 w-full" disabled={busy}>
                  Create account
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        )}

        {google && mode !== 'google_invite' && (
          <>
            <div className="flex items-center gap-3 text-xs text-muted-foreground" aria-hidden="true">
              <span className="h-px flex-1 bg-border" />
              or
              <span className="h-px flex-1 bg-border" />
            </div>
            <Button asChild variant="outline" className="h-9 w-full no-underline hover:no-underline">
              <a href={GOOGLE_SIGN_IN_URL} onClick={() => rememberViewForSignIn()}>
                <LogInIcon aria-hidden="true" />
                Continue with Google
              </a>
            </Button>
          </>
        )}

        <p className="border-t pt-4 text-xs leading-[18px] text-ink-2">{DISCLAIMER}</p>
      </div>
    </main>
  )
}

function Field({
  id,
  label,
  hint,
  ...props
}: ComponentProps<typeof Input> & { id: string; label: string; hint?: string }) {
  const hintId = hint ? `${id}-hint` : undefined
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} aria-describedby={hintId} {...props} />
      {hint && (
        <p id={hintId} className="text-xs leading-4 text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  )
}

function InviteField({ id }: { id: string }) {
  return (
    <Field
      id={id}
      name="invite_code"
      label="Invite code"
      autoComplete="off"
      spellCheck={false}
      placeholder="0000-XXXXX-XXXXX"
      hint="From your team. Each code works once."
      required
    />
  )
}
