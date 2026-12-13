import { createContext, createSignal, createUniqueId } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { DisclosureGlyph } from '../components/DisclosureIndicator'
import { PopupCaret } from '../components/PopupCaret'
import { Popover } from '../components/Popover'
import { CompoundControl } from '../internal/controlDecoration'
import { TableFilterFrame } from './TableTextFilter'
import type { TableMessages } from './messages'

export const TableFilterPane = createContext(false)

const invalidControl = '[aria-invalid="true"]:not(:disabled)'

export function focusInvalidTableFilter(
  region: HTMLElement | undefined,
  focus: (target: HTMLElement) => void,
) {
  if (!region) return false
  const inline = region.querySelector<HTMLElement>(invalidControl)
  if (inline) {
    focus(inline)
    return true
  }
  for (const trigger of region.querySelectorAll<HTMLButtonElement>(
    '[data-table-filter-editor]:not(:disabled)',
  )) {
    const popup = region.ownerDocument.getElementById(
      trigger.dataset.tableFilterEditor!,
    )
    const invalid = popup?.querySelector<HTMLElement>(invalidControl)
    if (!invalid) continue
    focus(trigger)
    queueMicrotask(() => {
      if (!trigger.isConnected) return
      if (trigger.getAttribute('aria-expanded') === 'true') invalid.focus()
      else trigger.click()
    })
    return true
  }
  return false
}

export function TableFilterPopover(props: {
  messages?: Partial<TableMessages>
  label: string
  clearLabel?: string
  value: string
  placeholder: string
  disabled?: boolean
  onClear: () => void
  children: JSX.Element
}) {
  const contentId = `table-filter-editor-${createUniqueId()}`
  const [open, setOpen] = createSignal(false)
  const [visited, setVisited] = createSignal(false)
  return (
    <TableFilterFrame
      messages={props.messages}
      label={props.label}
      clearLabel={props.clearLabel}
      value={props.value}
      disabled={props.disabled}
      onValueChange={() => {
        setOpen(false)
        setVisited(false)
        props.onClear()
      }}
      renderControl={(id, ref) => (
        <Popover
          placement="bottom-start"
          open={open() && !props.disabled}
          forceMount={visited()}
          onOpenChange={(next) => {
            if (next) setVisited(true)
            setOpen(next)
          }}
        >
          <Popover.Trigger
            id={id}
            ref={ref}
            class="popup-trigger ui-disclosure-trigger"
            disabled={props.disabled}
            data-table-filter-editor={contentId}
          >
            <span data-placeholder-shown={props.value ? undefined : ''}>
              {props.value || props.placeholder}
            </span>
            <span class="ui-choice-icon">
              <PopupCaret>
                <DisclosureGlyph />
              </PopupCaret>
            </span>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              id={contentId}
              class="table-filter-editor"
              onOpenAutoFocus={(event) => {
                const invalid = document
                  .getElementById(contentId)
                  ?.querySelector<HTMLElement>(invalidControl)
                if (invalid) {
                  event.preventDefault()
                  invalid.focus()
                }
              }}
            >
              <Popover.Title class="sr-only">{props.label}</Popover.Title>
              <CompoundControl value={false}>{props.children}</CompoundControl>
            </Popover.Content>
          </Popover.Portal>
        </Popover>
      )}
    />
  )
}
