import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { DISCLAIMER } from './copy'
import { SIGN_IN_MESSAGES } from './signInReason'

// MapLibre needs WebGL, which jsdom lacks.
vi.mock('./MapView', () => ({ MapView: () => <div data-testid="map" /> }))

const ACCOUNT = { email: 'analyst@example.com', name: 'Test Analyst' }

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status })
}

function apiError(status: number, code: string) {
  return json({ error: { code, message: code, details: {} } }, status)
}

/** `me` answers GET /api/v1/me; `layers` answers GET /api/v1/layers. */
function api({
  me,
  layers = () => json({ layers: [] }),
  logout = () => new Response(null, { status: 204 }),
}: {
  me: () => Response
  layers?: () => Response
  logout?: () => Response
}) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url.endsWith('/api/v1/me')) return me()
    if (url.endsWith('/api/v1/layers')) return layers()
    if (url.endsWith('/auth/logout') && init?.method === 'POST') return logout()
    if (url.endsWith('/health'))
      return json({ status: 'ok', version: '0.1.0', git_commit: 'abc', dataset_id: 'd', dataset_version: 'v1', sample: false })
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  const calls = (path: string) => fetchMock.mock.calls.filter(([url]) => String(url).endsWith(path))
  return { calls }
}

afterEach(() => {
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

describe('Sign-in (PRD 12.8, Screen 4)', () => {
  it('shows the sign-in screen without a session and loads nothing from the dataset', async () => {
    const { calls } = api({ me: () => apiError(401, 'UNAUTHENTICATED') })
    render(<App />)

    const link = await screen.findByRole('link', { name: 'Sign in with Google' })
    expect(link).toHaveAttribute('href', '/auth/login')
    expect(screen.getByRole('heading', { name: 'Land Check' })).toBeInTheDocument()
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByTestId('map')).not.toBeInTheDocument()
    expect(calls('/api/v1/layers')).toHaveLength(0)
  })

  it.each([
    ['not_allowed', SIGN_IN_MESSAGES.not_allowed],
    ['failed', SIGN_IN_MESSAGES.failed],
    ['cancelled', SIGN_IN_MESSAGES.cancelled],
  ])('shows the outcome of a sign-in that returned ?signin=%s, once', async (outcome, message) => {
    window.history.replaceState(null, '', `/?signin=${outcome}`)
    api({ me: () => apiError(401, 'UNAUTHENTICATED') })
    render(<App />)

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    // Removed from the address, so a reload does not show it again.
    expect(window.location.search).toBe('')
  })

  it('ignores an unknown outcome in the address', async () => {
    window.history.replaceState(null, '', '/?signin=<b>hi</b>')
    api({ me: () => apiError(401, 'UNAUTHENTICATED') })
    render(<App />)
    await screen.findByRole('link', { name: 'Sign in with Google' })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('tells an account removed from the allowlist that it is not allowed', async () => {
    api({ me: () => apiError(403, 'NOT_ALLOWED') })
    render(<App />)
    expect(await screen.findByRole('alert')).toHaveTextContent(SIGN_IN_MESSAGES.not_allowed)
  })

  it('shows the signed-in account in the header and signs out', async () => {
    const { calls } = api({ me: () => json(ACCOUNT) })
    render(<App />)

    const header = (await screen.findByRole('heading', { name: 'Land Check' })).closest('header')!
    expect(await within(header).findByText(ACCOUNT.email)).toBeInTheDocument()
    expect(calls('/api/v1/layers')).toHaveLength(1)

    fireEvent.click(within(header).getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('link', { name: 'Sign in with Google' })).toBeInTheDocument()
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
    expect(screen.getByRole('link', { name: 'Sign in with Google' })).toBeInTheDocument()
  })

  it('shows no account and no sign-out when sign-in is off', async () => {
    const { calls } = api({ me: () => apiError(404, 'NOT_FOUND') })
    render(<App />)
    await screen.findByTestId('map')
    expect(calls('/api/v1/layers')).toHaveLength(1)
    expect(screen.queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Sign in with Google' })).not.toBeInTheDocument()
  })
})
