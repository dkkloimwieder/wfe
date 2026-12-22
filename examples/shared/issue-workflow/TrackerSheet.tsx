import type { JSX } from '@solidjs/web'
import { Icon, Sheet } from '@wfe/components'
import { iconX } from '@wfe/components/icons'

export function TrackerSheet(props: {
  title: string
  description: string
  onClose: () => void
  restoreFocus: () => HTMLElement | undefined
  children: JSX.Element
}) {
  let title: HTMLElement | undefined
  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) props.onClose()
      }}
    >
      <Sheet.Portal>
        <Sheet.Overlay />
        <Sheet.Content
          class="tracker-sheet"
          size="wide"
          initialFocus={() => title}
          restoreFocus={props.restoreFocus}
        >
          <Sheet.Title
            class="sr-only"
            tabindex={-1}
            ref={(node) => (title = node)}
          >
            {props.title}
          </Sheet.Title>
          <Sheet.Description class="sr-only">
            {props.description}
          </Sheet.Description>
          <Sheet.CloseButton
            kind="icon"
            class="ui-icon-button record-sheet-close"
            variant="ghost"
            aria-label="Close"
          >
            <Icon glyph={iconX} />
          </Sheet.CloseButton>
          {props.children}
        </Sheet.Content>
      </Sheet.Portal>
    </Sheet>
  )
}
