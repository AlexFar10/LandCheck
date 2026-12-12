import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { DISCLAIMER } from './copy'
import { SIGN_IN_MESSAGES } from './signInReason'

// MapLibre needs WebGL, which jsdom lacks. The stand-in can fail a tile as the real map reports it.
vi.mock('./MapView', () => ({
  MapView: ({ onLayerError }: { onLayerError: (layerId: string, status?: number) => void }) => (
    <div data-testid="map">
      <button type="button" onClick={() => onLayerError('layer', 401)}>
        Tile refused
      </button>
      <button type="button" onClick={() => onLayerError('layer', 500)}>
        Tile failed
      </button>
    </div>
  ),
}))

const ACCOUNT = { email: 'analyst@example.com', name: 'Test Analyst' }

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status })
}

function apiError(status: number, code: string, message = code) {
  return json({ error: { code, message, details: {} } }, status)
}

type Handler = (body: unknown) => Response

/** A fake API. `me` answers GET /api/v1/me; the others answer their POST routes. */
function api({
  me,
  layers = () => json({ layers: [] }),
  google = false,
  login = () => json(ACCOUNT),
  signup = () => json(ACCOUNT, 201),
  logout = () => new Response(null, { status: 204 }),
}: {
  me: () => Response
  layers?: () => Response
  google?: boolean
  login?: Handler
  signup?: Handler
  logout?: () => Response
}) {
  const posts: Record<string, Handler> = {
    '/auth/login': login,
    '/auth/signup': signup,
  }
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (init?.method === 'POST') {
      if (url.endsWith('/auth/logout')) return logout()
      const path = Object.keys(posts).find((p) => url.endsWith(p))
      if (path) {
        expect(new Headers(init.headers).get('Content-Type')).toBe('application/json')
        return posts[path](JSON.parse(String(init.body)))
      }
    }
    if (url.endsWith('/api/v1/me')) return me()
    if (url.endsWith('/auth/config')) return json({ google })
    if (url.endsWith('/api/v1/layers')) return layers()
    if (url.endsWith('/health'))
      return json({ status: 'ok', version: '0.1.0', git_commit: 'abc', dataset_id: 'd', dataset_version: 'v1', sample: false })
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  const calls = (path: string) => fetchMock.mock.calls.filter(([url]) => String(url).endsWith(path))
  const bodyOf = (path: string) => JSON.parse(String(calls(path)[0][1]?.body))
  return { calls, bodyOf }
}

const signedOut = () => apiError(401, 'UNAUTHENTICATED')

function fill(label: string, value: string, container: HTMLElement = document.body) {
  fireEvent.change(within(container).getByLabelText(label), { target: { value } })
}

afterEach(() => {
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

describe('Sign-in (PRD 12.8, Screen 4)', () => {
  it('shows the sign-in form without a session and loads nothing from the dataset', async () => {
    const { calls } = api({ me: signedOut })
    render(<App />)

    const form = await screen.findByRole('form', { name: 'Sign in' })
    expect(within(form).getByLabelText('Email')).toHaveAttribute('autocomplete', 'email')
    expect(within(form).getByLabelText('Password')).toHaveAttribute('type', 'password')
    expect(screen.getByRole('tab', { name: 'Create account' })).toBeInTheDocument()
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByTestId('map')).not.toBeInTheDocument()
    expect(calls('/api/v1/layers')).toHaveLength(0)
    // Google is offered only when the server has a Google client.
    expect(screen.queryByRole('link', { name: 'Continue with Google' })).not.toBeInTheDocument()
  })

  it('offers Google when the server has it', async () => {
    api({ me: signedOut, google: true })
    render(<App />)
    const link = await screen.findByRole('link', { name: 'Continue with Google' })
    expect(link).toHaveAttribute('href', '/auth/google/login')
  })

  it('signs in with an email and password and opens the map', async () => {
    const { bodyOf, calls } = api({ me: signedOut })
    render(<App />)
    const form = await screen.findByRole('form', { name: 'Sign in' })
    fill('Email', 'analyst@example.com', form)
    fill('Password', 'correct horse battery', form)
    fireEvent.click(within(form).getByRole('button', { name: 'Sign in' }))

    await screen.findByTestId('map')
    expect(bodyOf('/auth/login')).toEqual({ email: 'analyst@example.com', password: 'correct horse battery' })
    const header = screen.getByRole('heading', { name: 'Land Check' }).closest('header')!
    expect(await within(header).findByText(ACCOUNT.email)).toBeInTheDocument()
    expect(calls('/api/v1/layers')).toHaveLength(1)
  })

  it('shows the API message when the password is wrong and stays on the form', async () => {
    api({
      me: signedOut,
      login: () => apiError(401, 'INVALID_CREDENTIALS', 'The email or password is not correct.'),
    })
    render(<App />)
    const form = await screen.findByRole('form', { name: 'Sign in' })
    fill('Email', 'analyst@example.com', form)
    fill('Password', 'wrong password!', form)
    fireEvent.click(within(form).getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('The email or password is not correct.')
    expect(within(form).getByRole('button', { name: 'Sign in' })).toBeEnabled()
    expect(screen.queryByTestId('map')).not.toBeInTheDocument()
  })

  it('creates an account with an invite code', async () => {
    const { bodyOf } = api({ me: signedOut })
    render(<App />)
    // Radix tabs switch on mouse down.
    fireEvent.mouseDown(await screen.findByRole('tab', { name: 'Create account' }), { button: 0 })
    const form = await screen.findByRole('form', { name: 'Create account' })
    fill('Name', 'Test Analyst', form)
    fill('Email', 'analyst@example.com', form)
    fill('Password', 'correct horse battery', form)
    fill('Invite code', '0001-ABCDE-FGHIJ', form)
    expect(within(form).getByLabelText('Password')).toHaveAttribute('autocomplete', 'new-password')
    fireEvent.click(within(form).getByRole('button', { name: 'Create account' }))

    await screen.findByTestId('map')
    expect(bodyOf('/auth/signup')).toEqual({
      name: 'Test Analyst',
      email: 'analyst@example.com',
      password: 'correct horse battery',
      invite_code: '0001-ABCDE-FGHIJ',
    })
  })

  it('shows why an account was not created', async () => {
    api({
      me: signedOut,
      signup: () => apiError(400, 'INVALID_INVITE', 'This invite code is not valid or was already used.'),
    })
    render(<App />)
    fireEvent.mouseDown(await screen.findByRole('tab', { name: 'Create account' }), { button: 0 })
    const form = await screen.findByRole('form', { name: 'Create account' })
    fill('Name', 'Test Analyst', form)
    fill('Email', 'analyst@example.com', form)
    fill('Password', 'correct horse battery', form)
    fill('Invite code', 'wrong', form)
    fireEvent.click(within(form).getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('This invite code is not valid or was already used.')
  })

  it('says a Google account needs no invite code, only when Google is offered (#177)', async () => {
    api({ me: signedOut, google: true })
    const { unmount } = render(<App />)
    await screen.findByRole('link', { name: 'Continue with Google' })
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Create account' }), { button: 0 })
    const withGoogle = await screen.findByRole('form', { name: 'Create account' })
    expect(within(withGoogle).getByLabelText('Invite code')).toBeRequired()
    expect(within(withGoogle).getByText(/Not needed with Continue with Google/)).toBeInTheDocument()
    unmount()

    api({ me: signedOut, google: false })
    render(<App />)
    await screen.findByRole('form', { name: 'Sign in' })
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Create account' }), { button: 0 })
    const passwordOnly = await screen.findByRole('form', { name: 'Create account' })
    expect(within(passwordOnly).getByText('From your team. Each code works once.')).toBeInTheDocument()
    expect(within(passwordOnly).queryByText(/Continue with Google/)).not.toBeInTheDocument()
  })

  it('has no invite step after Google, and ignores the old ?signin=needs_invite (#177)', async () => {
    window.history.replaceState(null, '', '/?signin=needs_invite')
    const { calls } = api({ me: signedOut, google: true })
    render(<App />)
    // The Google link appears once /auth/config answers, after the form.
    const google = await screen.findByRole('link', { name: 'Continue with Google' })
    expect(google).toHaveAttribute('href', '/auth/google/login')
    expect(screen.getByRole('form', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.queryByRole('form', { name: 'Finish with Google' })).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(calls('/auth/google/complete')).toHaveLength(0)
  })

  it.each([
    ['failed', SIGN_IN_MESSAGES.failed],
    ['cancelled', SIGN_IN_MESSAGES.cancelled],
    ['email_taken', SIGN_IN_MESSAGES.email_taken],
  ])('shows the outcome of a Google sign-in that returned ?signin=%s, once', async (outcome, message) => {
    window.history.replaceState(null, '', `/?signin=${outcome}`)
    api({ me: signedOut })
    render(<App />)

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    // Removed from the address, so a reload does not show it again.
    expect(window.location.search).toBe('')
  })

  it('ignores an unknown outcome in the address', async () => {
    window.history.replaceState(null, '', '/?signin=<b>hi</b>')
    api({ me: signedOut })
    render(<App />)
    await screen.findByRole('form', { name: 'Sign in' })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows the signed-in account in the header and signs out', async () => {
    const { calls } = api({ me: () => json(ACCOUNT) })
    render(<App />)

    const header = (await screen.findByRole('heading', { name: 'Land Check' })).closest('header')!
    expect(await within(header).findByText(ACCOUNT.email)).toBeInTheDocument()
    expect(calls('/api/v1/layers')).toHaveLength(1)

    fireEvent.click(within(header).getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('form', { name: 'Sign in' })).toBeInTheDocument()
    expect(calls('/auth/logout')).toHaveLength(1)
    expect(screen.queryByTestId('map')).not.toBeInTheDocument()
  })

  it('stays signed in and says so when sign-out fails', async () => {
    api({ me: () => json(ACCOUNT), logout: () => json({}, 500) })
    render(<App />)
    const header = (await screen.findByRole('heading', { name: 'Land Check' })).closest('header')!
    fireEvent.click(await within(header).findByRole('button', { name: 'Sign out' }))
    expect(await within(header).findByRole('alert')).toHaveTextContent('Sign-out failed. Try again.')
    expect(within(header).getByText(ACCOUNT.email)).toBeInTheDocument()
  })

  it('goes back to the sign-in screen when the session ends during use', async () => {
    api({ me: () => json(ACCOUNT), layers: () => apiError(401, 'UNAUTHENTICATED') })
    render(<App />)
    expect(await screen.findByRole('alert')).toHaveTextContent(SIGN_IN_MESSAGES.expired)
    expect(screen.getByRole('form', { name: 'Sign in' })).toBeInTheDocument()
  })

  it('goes back to the sign-in screen when a map tile is refused for a lost session', async () => {
    api({ me: () => json(ACCOUNT) })
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Tile refused' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(SIGN_IN_MESSAGES.expired)
    expect(screen.getByRole('form', { name: 'Sign in' })).toBeInTheDocument()
  })

  it('stays signed in when a map tile fails for another reason', async () => {
    api({ me: () => json(ACCOUNT) })
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Tile failed' }))
    expect(screen.queryByRole('form', { name: 'Sign in' })).not.toBeInTheDocument()
    expect(screen.getByTestId('map')).toBeInTheDocument()
  })

  it('shows no account and no sign-out when sign-in is off', async () => {
    const { calls } = api({ me: () => apiError(404, 'NOT_FOUND') })
    render(<App />)
    await screen.findByTestId('map')
    expect(calls('/api/v1/layers')).toHaveLength(1)
    expect(screen.queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument()
    expect(screen.queryByRole('form', { name: 'Sign in' })).not.toBeInTheDocument()
  })
})
