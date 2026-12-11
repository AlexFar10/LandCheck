import { useRef, useState } from 'react'
import { BookOpenCheckIcon, SettingsIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import { SETTINGS_COPY } from './tourSteps'

interface Props {
  remind: boolean
  onRemind: (remind: boolean) => void
  onOpenGuide: () => void
  /** False when the browser refuses to store the settings. */
  saved: boolean
}

/** The gear in the header: the guide's reminder and a way to open the guide (#137). */
export function Settings({ remind, onRemind, onOpenGuide, saved }: Props) {
  const [open, setOpen] = useState(false)
  // The guide takes the focus, so the closing popover must not hand it back to the gear.
  const openingGuide = useRef(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={SETTINGS_COPY.title} data-tour="settings">
          <SettingsIcon aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-labelledby="settings-title"
        className="flex flex-col gap-3"
        onCloseAutoFocus={(event) => {
          if (!openingGuide.current) return
          openingGuide.current = false
          event.preventDefault()
        }}
      >
        <h2 id="settings-title" className="text-[15px] leading-5 font-semibold">
          {SETTINGS_COPY.title}
        </h2>
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="guide-remind" className="leading-5 font-normal">
            {SETTINGS_COPY.remind}
          </Label>
          <Switch id="guide-remind" checked={remind} onCheckedChange={onRemind} />
        </div>
        <Button
          variant="outline"
          className="self-start"
          onClick={() => {
            openingGuide.current = true
            setOpen(false)
            onOpenGuide()
          }}
        >
          <BookOpenCheckIcon aria-hidden="true" />
          {SETTINGS_COPY.openNow}
        </Button>
        <p className="border-t pt-3 text-[12.5px] leading-[18px] text-muted-foreground">
          {saved ? SETTINGS_COPY.kept : SETTINGS_COPY.notKept}
        </p>
      </PopoverContent>
    </Popover>
  )
}
