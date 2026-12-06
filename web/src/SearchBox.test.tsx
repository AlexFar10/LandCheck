import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SearchBox } from './SearchBox'
import { SEARCH_MESSAGES } from './copy'

const ADDRESS = 'Strada Principala 12, Pechea'
const LABEL = 'Strada Principală 12, Pechea, România'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status })
}

function answer(response: () => Response | Promise<Response>) {
  const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => response())
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function searchFor(text: string) {
  fireEvent.change(screen.getByLabelText('Search an address'), { target: { value: text } })
  fireEvent.click(screen.getByRole('button', { name: 'Search' }))
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('SearchBox', () => {
  it('sends the address in a POST body, never in the URL', async () => {
    const fetchMock = answer(() => json({ lng: 27.77, lat: 45.62, label: LABEL, in_pilot: true }))
    render(<SearchBox onFound={() => {}} />)
    searchFor(`  ${ADDRESS} `)
    await screen.findByText(SEARCH_MESSAGES.found(LABEL))

    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toBe('/api/v1/geocode')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(String(init?.body))).toEqual({ q: ADDRESS })
  })

  it('hands a place inside the pilot to onFound', async () => {
    answer(() => json({ lng: 27.77, lat: 45.62, label: LABEL, in_pilot: true }))
    const onFound = vi.fn()
    render(<SearchBox onFound={onFound} />)
    searchFor(ADDRESS)
    await screen.findByText(SEARCH_MESSAGES.found(LABEL))
    expect(onFound).toHaveBeenCalledWith({ lng: 27.77, lat: 45.62, label: LABEL })
  })

  it('says when the place is outside the pilot, without selecting it', async () => {
    answer(() => json({ lng: 21.23, lat: 45.75, label: 'Timișoara, România', in_pilot: false }))
    const onFound = vi.fn()
    render(<SearchBox onFound={onFound} />)
    searchFor('Timisoara')
    const text = await screen.findByText(SEARCH_MESSAGES.outside('Timișoara, România'))
    expect(text).toHaveTextContent('does not mean the area is safe')
    expect(onFound).not.toHaveBeenCalled()
  })

  it('closes a found place\'s message when focus leaves, but keeps warnings (#112)', async () => {
    answer(() => json({ lng: 27.77, lat: 45.62, label: LABEL, in_pilot: true }))
    const { unmount } = render(<SearchBox onFound={() => {}} />)
    searchFor(ADDRESS)
    await screen.findByText(SEARCH_MESSAGES.found(LABEL))
    const box = screen.getByTestId('search-message')
    expect(box).toHaveAttribute('data-pinned', 'false')
    // Shown only while the search has focus, and never over the map's zoom buttons.
    expect(box.className).toMatch(/(^| )hidden( |$)/)
    expect(box.className).toContain('group-focus-within:flex')
    expect(box.className).toContain('right-12')
    unmount()

    answer(() => json({ error: { code: 'ADDRESS_NOT_FOUND', message: 'x' } }, 404))
    render(<SearchBox onFound={() => {}} />)
    searchFor(ADDRESS)
    await screen.findByText(SEARCH_MESSAGES.notFound)
    expect(screen.getByTestId('search-message')).toHaveAttribute('data-pinned', 'true')
    expect(screen.getByTestId('search-message').className).toMatch(/(^| )flex( |$)/)
  })

  it('says when the address is not found', async () => {
    answer(() =>
      json({ error: { code: 'ADDRESS_NOT_FOUND', message: 'No place.', details: {} } }, 404),
    )
    const onFound = vi.fn()
    render(<SearchBox onFound={onFound} />)
    searchFor('xqzw nowhere')
    expect(await screen.findByText(SEARCH_MESSAGES.notFound)).toBeInTheDocument()
    expect(onFound).not.toHaveBeenCalled()
  })

  it('says when the geocoder is unavailable', async () => {
    answer(() =>
      json({ error: { code: 'GEOCODER_UNAVAILABLE', message: 'Down.', details: {} } }, 503),
    )
    render(<SearchBox onFound={() => {}} />)
    searchFor(ADDRESS)
    expect(await screen.findByText(SEARCH_MESSAGES.unavailable)).toBeInTheDocument()
  })

  it('says when there were too many searches', async () => {
    answer(() =>
      json(
        { error: { code: 'TOO_MANY_REQUESTS', message: 'Too many.', details: { limit: 'geocode' } } },
        429,
      ),
    )
    const onFound = vi.fn()
    render(<SearchBox onFound={onFound} />)
    searchFor(ADDRESS)
    expect(await screen.findByText(SEARCH_MESSAGES.tooMany)).toBeInTheDocument()
    expect(onFound).not.toHaveBeenCalled()
  })

  it('treats an unreachable API like an unavailable geocoder', async () => {
    answer(() => {
      throw new TypeError('Failed to fetch')
    })
    render(<SearchBox onFound={() => {}} />)
    searchFor(ADDRESS)
    expect(await screen.findByText(SEARCH_MESSAGES.unavailable)).toBeInTheDocument()
  })

  it('gives each outcome its own message, and none calls a place safe', () => {
    const messages = [
      SEARCH_MESSAGES.outside('X'),
      SEARCH_MESSAGES.notFound,
      SEARCH_MESSAGES.unavailable,
      SEARCH_MESSAGES.tooMany,
    ]
    expect(new Set(messages).size).toBe(messages.length)
    // The PRD 10.3 sentence is the only mention of safety allowed, and only as a denial.
    for (const text of messages) {
      const rest = text.replace('This does not mean the area is safe.', '')
      expect(rest).not.toMatch(/safe|no (flood|risk|hazard)/i)
    }
  })

  it('asks for more text instead of searching for a very short input', () => {
    const fetchMock = answer(() => json({}))
    render(<SearchBox onFound={() => {}} />)
    searchFor(' ab ')
    expect(screen.getByText(SEARCH_MESSAGES.tooShort)).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('tells the user that the address goes to OpenCage and is not stored', () => {
    render(<SearchBox onFound={() => {}} />)
    expect(screen.getByText(/sent to OpenCage/)).toHaveTextContent('does not log or store it')
  })
})