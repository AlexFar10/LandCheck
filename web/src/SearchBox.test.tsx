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
    // Shown only while the search has focus, as wide as the search card (#145).
    expect(box.className).toMatch(/(^| )hidden( |$)/)
    expect(box.className).toContain('group-focus-within:flex')
    expect(box.className).toContain('right-0 left-0')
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
describe('SearchBox with a place pasted from Google Maps', () => {
  const LINK = 'https://www.google.com/maps/place/Pechea/@45.63,27.79,14z/data=!4m6!3m5!8m2!3d45.6334!4d27.8011'

  it('reads the pin from the link in the browser, without calling the geocoder', () => {
    const fetchMock = answer(() => json({}, 500))
    const onFound = vi.fn()
    render(<SearchBox onFound={onFound} hasData={() => true} />)
    searchFor(LINK)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(onFound).toHaveBeenCalledWith({ lng: 27.8011, lat: 45.6334, label: '45.6334° N, 27.8011° E' })
    expect(screen.getByText(SEARCH_MESSAGES.found('45.6334° N, 27.8011° E'))).toBeInTheDocument()
  })

  it('accepts a link longer than an address may be', () => {
    render(<SearchBox onFound={() => {}} />)
    expect(screen.getByLabelText('Search an address')).toHaveAttribute('maxLength', '4096')
  })

  it('reads plain coordinates', () => {
    const fetchMock = answer(() => json({}, 500))
    const onFound = vi.fn()
    render(<SearchBox onFound={onFound} hasData={() => true} />)
    searchFor('45.61, 27.80')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(onFound).toHaveBeenCalledWith({ lng: 27.8, lat: 45.61, label: '45.6100° N, 27.8000° E' })
  })

  it('says a pasted place is outside the data, without calling it safe', () => {
    answer(() => json({}, 500))
    const onFound = vi.fn()
    const onMiss = vi.fn()
    render(<SearchBox onFound={onFound} onMiss={onMiss} hasData={() => false} />)
    searchFor('44.43, 26.10')
    expect(onFound).not.toHaveBeenCalled()
    expect(onMiss).toHaveBeenCalled()
    expect(screen.getByText(SEARCH_MESSAGES.outside('44.4300° N, 26.1000° E'))).toBeInTheDocument()
  })

  it('waits for the layers before saying whether a pasted place has data', () => {
    const fetchMock = answer(() => json({}, 500))
    const onFound = vi.fn()
    const onMiss = vi.fn()
    render(<SearchBox onFound={onFound} onMiss={onMiss} />)
    searchFor('45.61, 27.80')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(onFound).not.toHaveBeenCalled()
    expect(onMiss).toHaveBeenCalled()
    expect(screen.getByText(SEARCH_MESSAGES.layersLoading)).toBeInTheDocument()
  })

  it("reads coordinates in Google's degrees and minutes in the browser", () => {
    const fetchMock = answer(() => json({}, 500))
    const onFound = vi.fn()
    render(<SearchBox onFound={onFound} hasData={() => true} />)
    searchFor("45°36'N 27°48'E")
    expect(fetchMock).not.toHaveBeenCalled()
    expect(onFound).toHaveBeenCalledWith({ lng: 27.8, lat: 45.6, label: '45.6000° N, 27.8000° E' })
  })

  it('asks for the full link instead of following a short one', () => {
    const fetchMock = answer(() => json({}, 500))
    const onMiss = vi.fn()
    render(<SearchBox onFound={() => {}} onMiss={onMiss} />)
    searchFor('https://maps.app.goo.gl/AbC123xyz')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(onMiss).toHaveBeenCalled()
    expect(screen.getByText(SEARCH_MESSAGES.shortLink)).toBeInTheDocument()
  })

  it('never sends a link it cannot read to the geocoder', () => {
    const fetchMock = answer(() => json({}, 500))
    render(<SearchBox onFound={() => {}} />)
    searchFor('https://www.google.com/maps/place/Pechea')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.getByText(SEARCH_MESSAGES.noPlace)).toBeInTheDocument()
  })

  it('still refuses an address longer than the API takes', () => {
    const fetchMock = answer(() => json({}, 500))
    render(<SearchBox onFound={() => {}} />)
    searchFor('Strada '.repeat(40))
    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.getByText(SEARCH_MESSAGES.tooLong)).toBeInTheDocument()
  })
})
