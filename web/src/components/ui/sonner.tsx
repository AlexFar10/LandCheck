import { Toaster as Sonner, type ToasterProps } from 'sonner'

/** Short confirmations, such as "Link copied". Styled with the app's tokens. */
function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="bottom-center"
      duration={3500}
      toastOptions={{
        classNames: {
          toast:
            'font-sans !rounded-lg !border !border-border !bg-background !text-foreground !shadow-md !text-[13px] !leading-5',
          description: '!text-muted-foreground !text-[12.5px]',
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
