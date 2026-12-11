import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { SearchIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ApiError, geocode } from './api'
import { SEARCH_MESSAGES } from './copy'
import { formatPlace } from './format'
import { parseSharedPlace } from './sharedPlace'
import { Kbd } from '@/components/ui/kbd'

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
  | { status: 'too_many' }
  | { status: 'too_short' }
  | { status: 'too_long' }
  | { status: 'short_link' }
  | { status: 'no_place' }
  | { status: 'layers_loading' }

// The same limits as the API (landcheck/api/main.py).
const MIN_CHARS = 3
const MAX_CHARS = 200
// A pasted Google Maps link can be far longer than an address. It is read here, not sent.
const MAX_PASTE = 4096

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
    case 'too_many':
      return SEARCH_MESSAGES.tooMany
    case 'too_long':
      return SEARCH_MESSAGES.tooLong
    case 'short_link':
      return SEARCH_MESSAGES.shortLink
    case 'no_place':
      return SEARCH_MESSAGES.noPlace
    case 'layers_loading':
      return SEARCH_MESSAGES.layersLoading
  }
}

interface Props {
  /** A found address inside the data. The app selects it like a click on the map. */
  onFound: (place: FoundPlace) => void
  /** A search that found nothing to show, so the app clears the place of an earlier search. */
  onMiss?: () => void
  /** Whether Land Check has data at a point, like the API's in_pilot. Used for a pasted link or
   * coordinates, which skip the geocoder. Absent while the layers are loading. */
  hasData?: (lng: number, lat: number) => boolean
}

/**
 * Address search (issue #70). Every outcome other than onFound only shows a message here, and
 * calls onMiss so the evidence of an earlier search is not read as the answer to this one.
 */
export function SearchBox({ onFound, onMiss = () => {}, hasData }: Props) {
  const [query, setQuery] = useState('')
  const [state, setState] = useState<SearchState>({ status: 'idle' })
  // Only the latest search may change the state, so a slow earlier answer cannot overwrite it.
  const latest = useRef(0)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const q = query.trim()
    // A Google Maps link or coordinates: read here, never sent to the geocoder (#70).
    const shared = parseSharedPlace(q)
    if (shared) {
      // A slower address search still running must not overwrite this answer.
      ++latest.current
      if (shared.kind !== 'place') {
        setState({ status: shared.kind })
        onMiss()
        return
      }
      const { lng, lat } = shared.place
      const label = formatPlace(shared.place)
      // Until the layers arrive, nothing says whether the point is inside the data (#139 review).
      if (!hasData) {
        setState({ status: 'layers_loading' })
        onMiss()
        return
      }
      if (!hasData(lng, lat)) {
        setState({ status: 'outside', label })
        onMiss()
        return
      }
      setState({ status: 'found', label })
      onFound({ lng, lat, label })
      return
    }
    if (q.length > MAX_CHARS) {
      setState({ status: 'too_long' })
      return
    }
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
      const code = err instanceof ApiError ? err.code : null
      if (code === 'ADDRESS_NOT_FOUND') next = { status: 'not_found' }
      // The rate limit of #108 (PRD 12.12).
      else if (code === 'TOO_MANY_REQUESTS') next = { status: 'too_many' }
      // GEOCODER_UNAVAILABLE, the API being down, or anything else.
      else next = { status: 'unavailable' }
    }
    if (id !== latest.current) return
    setState(next)
    if (next.status !== 'found') onMiss()
  }

  const text = message(state)
  const warn = state.status !== 'searching' && state.status !== 'found'
  // A found place is named again in the evidence panel, so its message closes once focus leaves
  // the search. Warnings stay until the next search (#112).
  const pinned = text !== null && state.status !== 'found'
  return (
    // The search is a card over the top left of the map (#145). The message and the privacy
    // note open in a box under it while the search has focus or has a warning (#112).
    <form className="group relative" role="search" aria-label="Address search" onSubmit={submit}>
      <label htmlFor="address-search" className="sr-only">
        Search an address
      </label>
      <div className="flex h-11 items-center gap-1 rounded-xl border bg-background pr-1 pl-2 shadow-md focus-within:ring-2 focus-within:ring-ring">
        <div className="relative flex min-w-0 flex-1">
        <input
          id="address-search"
          aria-keyshortcuts="/"
          type="search"
          value={query}
          maxLength={MAX_PASTE}
          placeholder="Address, Google Maps link or coordinates"
          autoComplete="off"
          onChange={(event) => setQuery(event.target.value)}
          className="peer h-9 min-w-0 flex-1 bg-transparent px-1.5 pr-8 text-[13px] outline-none max-[900px]:pr-1.5"
        />
        {/* The shortcut, while the box is empty and not in use. Not on touch screens. */}
        {query === '' && (
          <Kbd
            aria-hidden="true"
            className="absolute top-2 right-1.5 peer-focus:hidden max-[900px]:hidden"
          >
            /
          </Kbd>
        )}
        </div>
        <Button
          type="submit"
          size="icon"
          variant="ghost"
          aria-label="Search"
          title="Search"
          className="size-9"
          disabled={state.status === 'searching'}
        >
          <SearchIcon aria-hidden="true" />
        </Button>
      </div>
      <div
        data-testid="search-message"
        data-pinned={pinned}
        className={`absolute top-full right-0 left-0 z-10 mt-1.5 flex-col gap-1.5 rounded-md border bg-background p-3 shadow-md group-focus-within:flex ${pinned ? 'flex' : 'hidden'}`}
      >
        {/* Announced by screen readers. Not role="status": that role belongs to the API status. */}
        <p
          className={`text-[13px] leading-5 empty:hidden ${warn ? 'text-danger' : 'text-foreground'}`}
          aria-live="polite"
        >
          {text}
        </p>
        <p className="text-[12px] leading-[17px] text-muted-foreground">
          {SEARCH_MESSAGES.privacy}{' '}
          <a
            href="https://opencagedata.com/gdpr"
            target="_blank"
            rel="noopener noreferrer"
            className="text-link underline underline-offset-2"
          >
            OpenCage privacy
          </a>
        </p>
      </div>
    </form>
  )
}