import { useRef, useState, type ReactNode } from 'react'
import {
  BookOpenIcon,
  LayoutGridIcon,
  LogOutIcon,
  MapIcon,
  MapPinIcon,
  MenuIcon,
  MountainIcon,
  SproutIcon,
  WavesIcon,
  type LucideIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { LogoMark } from '@/components/LogoMark'
import { cn } from '@/lib/utils'
import type { Account } from './api'
import { MENU_COPY } from './copy'
import { formatPlace } from './format'
import type { Place } from './types'
import type { Page } from './viewLink'

const EYEBROW = 'text-[11px] font-semibold tracking-wider text-muted-foreground uppercase'

export interface AppMenuProps {
  account: Account | null
  onSignOut: () => void
  signOutFailed: boolean
  /** The page on screen: the map or one of the pages (#146). */
  page: Page | 'map'
  onPage: (page: Page | 'map') => void
  /** The places last checked in this browser (recentPlaces.ts). */
  recent: Place[]
  onRecent: (place: Place) => void
  onClearRecent: () => void
  /** Puts the cursor in the address search. */
  onCheckPlace: () => void
  /** The Settings button. Rendered once, so the guide's "settings" step finds one element. */
  settings: ReactNode
}

/** The menu column from Stefana's mockup A (#145). Below 900 px it is a top bar: the mark, the
 * Settings gear and a menu button that opens the same items in a popover. */
export function AppMenu({
  account,
  onSignOut,
  signOutFailed,
  page,
  onPage,
  recent,
  onRecent,
  onClearRecent,
  onCheckPlace,
  settings,
}: AppMenuProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const keepFocus = useRef(false)
  // Each item closes the popover first, so on a phone the map is in view again.
  const items = (
    <MenuItems
      recent={recent}
      onCheckPlace={() => {
        keepFocus.current = menuOpen
        setMenuOpen(false)
        onCheckPlace()
      }}
      page={page}
      onPage={(next) => {
        setMenuOpen(false)
        onPage(next)
      }}
      onRecent={(place) => {
        setMenuOpen(false)
        onRecent(place)
      }}
      onClearRecent={onClearRecent}
    />
  )

  return (
    <header className="flex min-h-0 flex-col gap-5 overflow-y-auto border-r bg-subtle px-4 py-5 max-[900px]:flex-row max-[900px]:items-center max-[900px]:gap-2 max-[900px]:overflow-visible max-[900px]:border-r-0 max-[900px]:border-b max-[900px]:bg-background max-[900px]:px-3 max-[900px]:py-2">
      <div className="flex min-w-0 items-center gap-2.5 px-1 max-[900px]:px-0">
        <LogoMark />
        <div className="flex min-w-0 flex-col">
          <h1 className="text-[15px] leading-[19px] font-semibold">Land Check</h1>
          <p className="truncate text-xs leading-4 text-muted-foreground">{MENU_COPY.subtitle}</p>
        </div>
      </div>

      <div className="flex flex-col gap-5 max-[900px]:hidden">{items}</div>

      <div className="mt-auto flex flex-col gap-3 max-[900px]:mt-0 max-[900px]:ml-auto">
        <PilotCard className="max-[900px]:hidden" />
        {/* The email gets its own line in the column, so it is rarely cut. */}
        {account && (
          <p
            className="truncate px-1 text-[12.5px] leading-[18px] text-ink-2 max-[900px]:hidden"
            title={account.name || undefined}
          >
            <span className="sr-only">Signed in as </span>
            {account.email}
          </p>
        )}
        <div className="flex min-w-0 items-center gap-1">
          {account && (
            <Button variant="ghost" size="sm" className="-ml-1 max-[900px]:hidden" onClick={onSignOut}>
              <LogOutIcon aria-hidden="true" />
              Sign out
            </Button>
          )}
          <div className="ml-auto flex items-center">{settings}</div>
          <Popover open={menuOpen} onOpenChange={setMenuOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="icon" aria-label={MENU_COPY.menu} className="min-[901px]:hidden">
                <MenuIcon aria-hidden="true" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className="flex w-[min(320px,calc(100vw-24px))] flex-col gap-5"
              onCloseAutoFocus={(event) => {
                // An item that moves the focus (the search) keeps it there.
                if (keepFocus.current) event.preventDefault()
                keepFocus.current = false
              }}
            >
              {items}
              {account && (
                <AccountRow account={account} onSignOut={onSignOut} signOutFailed={signOutFailed} />
              )}
            </PopoverContent>
          </Popover>
        </div>
        {signOutFailed && (
          <span role="alert" className="px-1 text-[12px] text-danger max-[900px]:hidden">
            Sign-out failed. Try again.
          </span>
        )}
      </div>
    </header>
  )
}

const MAIN: { page: Page | 'map'; label: string; icon: LucideIcon }[] = [
  { page: 'overview', label: MENU_COPY.overview, icon: LayoutGridIcon },
  { page: 'map', label: MENU_COPY.map, icon: MapIcon },
]
const SECTIONS: { page: Page; label: string; icon: LucideIcon }[] = [
  { page: 'flood', label: MENU_COPY.flood, icon: WavesIcon },
  { page: 'ground', label: MENU_COPY.ground, icon: MountainIcon },
  { page: 'vegetation', label: MENU_COPY.vegetation, icon: SproutIcon },
  { page: 'sources', label: MENU_COPY.sources, icon: BookOpenIcon },
]

function NavItem({
  item,
  current,
  onPage,
}: {
  item: { page: Page | 'map'; label: string; icon: LucideIcon }
  current: boolean
  onPage: (page: Page | 'map') => void
}) {
  const Icon = item.icon
  return (
    <li>
      <Button
        variant="ghost"
        aria-current={current ? 'page' : undefined}
        className={cn('h-9 w-full justify-start', current ? 'bg-muted font-semibold' : 'font-normal text-ink-2')}
        onClick={() => onPage(item.page)}
      >
        <Icon aria-hidden="true" />
        {item.label}
      </Button>
    </li>
  )
}

function MenuItems({
  recent,
  onCheckPlace,
  page,
  onPage,
  onRecent,
  onClearRecent,
}: {
  recent: Place[]
  onCheckPlace: () => void
  page: Page | 'map'
  onPage: (page: Page | 'map') => void
  onRecent: (place: Place) => void
  onClearRecent: () => void
}) {
  return (
    <>
      <Button className="h-11 w-full" onClick={onCheckPlace} aria-keyshortcuts="/">
        <MapPinIcon aria-hidden="true" />
        {MENU_COPY.checkPlace}
      </Button>

      <nav aria-label="Main" className="flex flex-col gap-3">
        <ul className="flex flex-col gap-0.5">
          {MAIN.map((item) => (
            <NavItem key={item.page} item={item} current={page === item.page} onPage={onPage} />
          ))}
        </ul>
        <div className="flex flex-col gap-1">
          <h2 className={cn(EYEBROW, 'px-1')}>{MENU_COPY.sections}</h2>
          <ul className="flex flex-col gap-0.5">
            {SECTIONS.map((item) => (
              <NavItem key={item.page} item={item} current={page === item.page} onPage={onPage} />
            ))}
          </ul>
        </div>
      </nav>

      <section aria-labelledby="recent-heading" className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 px-1">
          <h2 id="recent-heading" className={EYEBROW}>
            {MENU_COPY.recent}
          </h2>
          {recent.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-1.5 text-[11.5px] text-muted-foreground"
              aria-label="Clear recent places"
              onClick={onClearRecent}
            >
              {MENU_COPY.clearRecent}
            </Button>
          )}
        </div>
        {recent.length === 0 ? (
          <p className="px-1 text-[12px] leading-[17px] text-muted-foreground">{MENU_COPY.noRecent}</p>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {recent.map((place) => (
              <li key={`${place.lng},${place.lat}`}>
                <Button
                  variant="ghost"
                  className="h-8 w-full justify-start px-1 font-mono text-[11.5px] font-normal text-ink-2"
                  onClick={() => onRecent(place)}
                >
                  {formatPlace(place)}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

/** The account in the narrow menu's popover. */
function AccountRow({
  account,
  onSignOut,
  signOutFailed,
}: {
  account: Account
  onSignOut: () => void
  signOutFailed: boolean
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex min-w-0 items-center justify-between gap-1.5">
        <span className="min-w-0 truncate px-1 text-[12.5px] text-ink-2" title={account.name || undefined}>
          <span className="sr-only">Signed in as </span>
          {account.email}
        </span>
        <Button variant="ghost" size="sm" onClick={onSignOut}>
          <LogOutIcon aria-hidden="true" />
          Sign out
        </Button>
      </div>
      {signOutFailed && (
        <span role="alert" className="px-1 text-[12px] text-danger">
          Sign-out failed. Try again.
        </span>
      )}
    </div>
  )
}

function PilotCard({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-col gap-0.5 rounded-xl bg-primary px-3.5 py-3 text-primary-foreground', className)}>
      <span className="text-[11px] text-primary-foreground/70">{MENU_COPY.pilotLabel}</span>
      <span className="text-[14px] leading-5 font-semibold">{MENU_COPY.pilotName}</span>
      <span className="text-[11px] text-primary-foreground/70">{MENU_COPY.pilotNote}</span>
    </div>
  )
}
