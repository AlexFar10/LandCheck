import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

/** Variants follow PRD 10.5: observed is filled, not observed and no data are outlined, not
 * assessed is dashed. Each badge also carries a text label, so none relies on colour. */
const badgeVariants = cva(
  'inline-flex h-[22px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded px-2 text-xs font-medium leading-none [&_svg]:size-3.5 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        observed: 'border border-primary bg-primary text-primary-foreground',
        outline: 'border border-muted-foreground/60 bg-background text-ink-2',
        dashed: 'border border-dashed border-muted-foreground/60 bg-background text-muted-foreground',
        tag: 'h-5 border border-ink-2 bg-background px-1.5 text-[11.5px] text-ink-2',
        analysis: 'h-5 border border-analysis bg-analysis-soft px-1.5 text-[11.5px] text-analysis-ink',
        sample: 'h-5 border border-sample bg-sample px-1.5 text-[11.5px] uppercase tracking-wide text-white',
      },
    },
    defaultVariants: { variant: 'outline' },
  },
)

function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />
}

// The variants are shared with other components, as in shadcn/ui.
// oxlint-disable-next-line react/only-export-components
export { Badge, badgeVariants }
