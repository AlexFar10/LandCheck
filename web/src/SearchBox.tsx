import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError, geocode } from './api'
import { SEARCH_MESSAGES } from './copy'

export interface FoundPlace {
  lng: number
  lat: number
  label: string
}

type SearchState =
  | { status: 'idle' }
  | { status: 'searching' }
  | { status: 'found'; label: string }
  | { status: 'outside'; label: string }
  | { status: 'not_found' }
  | { status: 'unavailable' }
  | { status: 'too_short' }

// The same limits as the API (landcheck/api/main.py).
const MIN_CHARS = 3
const MAX_CHARS = 200

function message(state: SearchState): string | null {
  switch (state.status) {
    case 'idle':
      return null
    case 'searching':
      return SEARCH_MESSAGES.searching
    case 'found':
      return SEARCH_MESSAGES.found(state.label)
    case 'outside':
      return SEARCH_MESSAGES.outside(state.label)
    case 'not_found':
      return SEARCH_MESSAGES.notFound
    case 'unavailable':
      return SEARCH_MESSAGES.unavailable
    case 'too_short':
      return SEARCH_MESSAGES.tooShort
  }
}

interface Props {
  /** A found address inside the data. The app selects it like a click on the map. */
  onFound: (place: FoundPlace) => void
  /** A search that found nothing to show, so the app clears the place of an earlier search. */
  onMiss?: () => void
}

/**
 * Address search (issue #70). Every outcome other than onFound only shows a message here, and
 * calls onMiss so the evidence of an earlier search is not read as the answer to this one.
 */
export function SearchBox({ onFound, onMiss = () => {} }: Props) {
  const [query, setQuery] = useState('')
  const [state, setState] = useState<SearchState>({ status: 'idle' })
  // Only the latest search may change the state, so a slow earlier answer cannot overwrite it.
  const latest = useRef(0)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const q = query.trim()
    if (q.length < MIN_CHARS) {
      setState({ status: 'too_short' })
      return
    }
    const id = ++latest.current
    setState({ status: 'searching' })
    let next: SearchState
    try {
      const result = await geocode(q)
      if (result.in_pilot) {
        next = { status: 'found', label: result.label }
        onFound({ lng: result.lng, lat: result.lat, label: result.label })
      } else {
        next = { status: 'outside', label: result.label }
      }
    } catch (err) {
      next =
        err instanceof ApiError && err.code === 'ADDRESS_NOT_FOUND'
          ? { status: 'not_found' }
          : // GEOCODER_UNAVAILABLE, the API being down, or anything else.
            { status: 'unavailable' }
    }
    if (id !== latest.current) return
    setState(next)
    if (next.status !== 'found') onMiss()
  }

  const text = message(state)
  return (
    <form className="search" role="search" aria-label="Address search" onSubmit={submit}>
      <label htmlFor="address-search">Search an address</label>
      <div className="search-row">
        <input
          id="address-search"
          type="search"
          value={query}
          maxLength={MAX_CHARS}
          placeholder="e.g. Strada Principală, Pechea"
          autoComplete="off"
          onChange={(event) => setQuery(event.target.value)}
        />
        <button type="submit" disabled={state.status === 'searching'}>
          Search
        </button>
      </div>
      {/* Announced by screen readers. Not role="status": that role belongs to the API status. */}
      <p className={`search-message search-${state.status}`} aria-live="polite">
        {text}
      </p>
      <p className="search-privacy">
        {SEARCH_MESSAGES.privacy}{' '}
        <a href="https://opencagedata.com/gdpr" target="_blank" rel="noopener noreferrer">
          OpenCage privacy
        </a>
      </p>
    </form>
  )
}